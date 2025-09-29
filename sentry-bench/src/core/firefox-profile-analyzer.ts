import fs from 'fs-extra';
import * as path from 'path';

export interface FirefoxProfileData {
  meta: {
    interval: number;
    startTime: number;
    processType: number;
    product: string;
    version: number;
    sampleUnits: {
      time: string;
      eventDelay?: string;
      threadCPUDelta?: string;
    };
    categories: Array<{
      name: string;
      color: string;
      subcategories: string[];
    }>;
    vernierUserMetadata?: any;
  };
  threads: Array<{
    name: string;
    isMainThread: boolean;
    processStartupTime: number;
    registerTime: number;
    pid: number;
    tid: number;
    samples: {
      stack: number[];
      time: number[];
      weight: number[];
      weightType: string;
      length: number;
    };
    markers: {
      data: Array<{
        type: string;
        gc_by?: string;
        state?: string;
        cause?: { stack: number };
        fiber_id?: number;
      }>;
      name: number[];
      startTime: number[];
      endTime: number[];
      phase: number[];
      category: number[];
      length: number;
    };
    funcTable: {
      name: number[];
      fileName: number[];
      lineNumber: number[];
      length: number;
    };
    frameTable: {
      func: number[];
      category: number[];
      subcategory: number[];
      line: number[];
      length: number;
    };
    stackTable: {
      frame: number[];
      category: number[];
      subcategory: number[];
      prefix: (number | null)[];
      length: number;
    };
    stringArray: string[];
  }>;
  counters: any[];
  libs: any[];
}

export interface ProfileAnalysisResult {
  executionMetrics: {
    totalDurationMs: number;
    samplingIntervalMs: number;
    sampleCount: number;
    threadsAnalyzed: number;
  };
  threadAnalysis: {
    mainThread: ThreadAnalysis;
    backgroundThreads: ThreadAnalysis[];
    threadSummary: {
      totalThreads: number;
      activeThreads: number;
      threadNames: string[];
    };
  };
  gcAnalysis: {
    totalPauses: number;
    totalPauseTimeMs: number;
    averagePauseMs: number;
    maxPauseMs: number;
    gcTriggers: { [trigger: string]: number };
  };
  performanceHotspots: {
    topFunctions: Array<{
      name: string;
      fileName: string;
      sampleCount: number;
      percentage: number;
      category: string;
    }>;
    categoryBreakdown: { [category: string]: number };
  };
  memoryInsights: {
    allocationEvents: number;
    retainedMemoryEvents: number;
    fiberSwitches: number;
  };
}

export interface ThreadAnalysis {
  name: string;
  isMainThread: boolean;
  sampleCount: number;
  executionTimeMs: number;
  stalledTimeMs: number;
  suspendedTimeMs: number;
  gcPauseTimeMs: number;
  topFunctions: Array<{
    name: string;
    sampleCount: number;
    percentage: number;
  }>;
}

export interface LineLevelBreakdown {
  functionName: string;
  fileName: string;
  totalSamples: number;
  percentage: number;
  lines: Array<{
    lineNumber: number;
    sampleCount: number;
    percentage: number;
  }>;
}

export class FirefoxProfileAnalyzer {
  async analyzeProfile(profilePath: string): Promise<ProfileAnalysisResult> {
    const profileData = await this.loadProfile(profilePath);

    return {
      executionMetrics: this.analyzeExecutionMetrics(profileData),
      threadAnalysis: this.analyzeThreads(profileData),
      gcAnalysis: this.analyzeGarbageCollection(profileData),
      performanceHotspots: this.analyzePerformanceHotspots(profileData),
      memoryInsights: this.analyzeMemoryInsights(profileData)
    };
  }

  async analyzeMultipleProfiles(profilePaths: string[]): Promise<ProfileAnalysisResult[]> {
    const results = [];
    for (const profilePath of profilePaths) {
      try {
        const result = await this.analyzeProfile(profilePath);
        results.push(result);
      } catch (error) {
        console.warn(`Failed to analyze profile ${profilePath}:`, error);
      }
    }
    return results;
  }

  private async loadProfile(profilePath: string): Promise<FirefoxProfileData> {
    if (!await fs.pathExists(profilePath)) {
      throw new Error(`Profile file not found: ${profilePath}`);
    }

    const content = await fs.readFile(profilePath, 'utf8');
    try {
      return JSON.parse(content) as FirefoxProfileData;
    } catch (error) {
      throw new Error(`Invalid JSON in profile file ${profilePath}: ${error}`);
    }
  }

  private analyzeExecutionMetrics(profile: FirefoxProfileData): ProfileAnalysisResult['executionMetrics'] {
    const allSamples = profile.threads.flatMap(thread => thread.samples.time);
    const minTime = Math.min(...allSamples);
    const maxTime = Math.max(...allSamples);

    return {
      totalDurationMs: maxTime - minTime,
      samplingIntervalMs: profile.meta.interval / 1000, // Convert microseconds to milliseconds
      sampleCount: allSamples.length,
      threadsAnalyzed: profile.threads.length
    };
  }

  private analyzeThreads(profile: FirefoxProfileData): ProfileAnalysisResult['threadAnalysis'] {
    const mainThread = profile.threads.find(t => t.isMainThread);
    const backgroundThreads = profile.threads.filter(t => !t.isMainThread);

    return {
      mainThread: mainThread ? this.analyzeThread(mainThread, profile) : this.createEmptyThreadAnalysis(),
      backgroundThreads: backgroundThreads.map(thread => this.analyzeThread(thread, profile)),
      threadSummary: {
        totalThreads: profile.threads.length,
        activeThreads: profile.threads.filter(t => t.samples.length > 0).length,
        threadNames: profile.threads.map(t => t.name)
      }
    };
  }

  private analyzeThread(thread: FirefoxProfileData['threads'][0], profile: FirefoxProfileData): ThreadAnalysis {
    const samples = thread.samples;
    const markers = thread.markers;

    // Calculate execution time from samples
    const executionTimeMs = samples.time.length > 0 ?
      Math.max(...samples.time) - Math.min(...samples.time) : 0;

    // Analyze thread state markers
    const stalledMarkers = markers.data.filter(m => m.type === 'THREAD_STALLED');
    const suspendedMarkers = markers.data.filter(m => m.type === 'THREAD_SUSPENDED');
    const gcMarkers = markers.data.filter(m => m.type === 'GC_PAUSE');

    const stalledTimeMs = this.calculateMarkerDuration(stalledMarkers, markers);
    const suspendedTimeMs = this.calculateMarkerDuration(suspendedMarkers, markers);
    const gcPauseTimeMs = this.calculateMarkerDuration(gcMarkers, markers);

    // Analyze top functions
    const topFunctions = this.getTopFunctions(thread, 10);

    return {
      name: thread.name,
      isMainThread: thread.isMainThread,
      sampleCount: samples.length,
      executionTimeMs,
      stalledTimeMs,
      suspendedTimeMs,
      gcPauseTimeMs,
      topFunctions
    };
  }

  private calculateMarkerDuration(markerData: any[], markers: any): number {
    let totalDuration = 0;
    for (let i = 0; i < markerData.length; i++) {
      const startTime = markers.startTime[i] || 0;
      const endTime = markers.endTime[i] || startTime;
      totalDuration += endTime - startTime;
    }
    return totalDuration;
  }

  private getTopFunctions(thread: FirefoxProfileData['threads'][0], limit: number): Array<{
    name: string;
    sampleCount: number;
    percentage: number;
  }> {
    const functionCounts = new Map<string, number>();
    const totalSamples = thread.samples.length;

    // Count samples per function
    for (const stackId of thread.samples.stack) {
      const stack = this.getStackFrames(stackId, thread);
      for (const frame of stack) {
        const funcName = thread.stringArray[thread.funcTable.name[frame.func]] || 'unknown';
        functionCounts.set(funcName, (functionCounts.get(funcName) || 0) + 1);
      }
    }

    // Sort and return top functions
    return Array.from(functionCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([name, count]) => ({
        name,
        sampleCount: count,
        percentage: totalSamples > 0 ? (count / totalSamples) * 100 : 0
      }));
  }

  private getStackFrames(stackId: number, thread: FirefoxProfileData['threads'][0]): Array<{ func: number }> {
    const frames = [];
    let currentStackId: number | null = stackId;

    while (currentStackId !== null && currentStackId < thread.stackTable.length) {
      const frameId = thread.stackTable.frame[currentStackId];
      if (frameId < thread.frameTable.length) {
        frames.push({ func: thread.frameTable.func[frameId] });
      }
      currentStackId = thread.stackTable.prefix[currentStackId];
    }

    return frames;
  }

  private analyzeGarbageCollection(profile: FirefoxProfileData): ProfileAnalysisResult['gcAnalysis'] {
    const allGcMarkers = profile.threads.flatMap(thread =>
      thread.markers.data
        .map((marker, index) => ({ marker, index }))
        .filter(({ marker }) => marker.type === 'GC_PAUSE')
        .map(({ marker, index }) => ({
          ...marker,
          startTime: thread.markers.startTime[index],
          endTime: thread.markers.endTime[index]
        }))
    );

    const pauseDurations = allGcMarkers.map(gc => (gc.endTime || gc.startTime) - gc.startTime);
    const totalPauseTime = pauseDurations.reduce((sum, duration) => sum + duration, 0);
    const maxPauseMs = pauseDurations.reduce((max, duration) => Math.max(max, duration), 0);

    const gcTriggers: { [trigger: string]: number } = {};
    allGcMarkers.forEach(gc => {
      const trigger = gc.gc_by || 'unknown';
      gcTriggers[trigger] = (gcTriggers[trigger] || 0) + 1;
    });

    return {
      totalPauses: allGcMarkers.length,
      totalPauseTimeMs: totalPauseTime,
      averagePauseMs: allGcMarkers.length > 0 ? totalPauseTime / allGcMarkers.length : 0,
      maxPauseMs,
      gcTriggers
    };
  }

  private analyzePerformanceHotspots(profile: FirefoxProfileData): ProfileAnalysisResult['performanceHotspots'] {
    const functionStats = new Map<string, { count: number; fileName: string; category: string }>();
    const categoryStats = new Map<string, number>();
    let totalSamples = 0;

    for (const thread of profile.threads) {
      totalSamples += thread.samples.length;

      for (const stackId of thread.samples.stack) {
        const frames = this.getStackFrames(stackId, thread);

        for (const frame of frames) {
          const funcName = thread.stringArray[thread.funcTable.name[frame.func]] || 'unknown';
          const fileName = thread.stringArray[thread.funcTable.fileName[frame.func]] || 'unknown';
          const categoryId = thread.frameTable.category[frame.func] || 0;
          const categoryName = profile.meta.categories[categoryId]?.name || 'unknown';

          // Update function stats
          const existing = functionStats.get(funcName) || { count: 0, fileName, category: categoryName };
          existing.count++;
          functionStats.set(funcName, existing);

          // Update category stats
          categoryStats.set(categoryName, (categoryStats.get(categoryName) || 0) + 1);
        }
      }
    }

    // Return top 100 functions to allow for better filtering in analysis
    const topFunctions = Array.from(functionStats.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 100)
      .map(([name, stats]) => ({
        name,
        fileName: stats.fileName,
        sampleCount: stats.count,
        percentage: totalSamples > 0 ? (stats.count / totalSamples) * 100 : 0,
        category: stats.category
      }));

    const categoryBreakdown = Object.fromEntries(categoryStats.entries());

    return {
      topFunctions,
      categoryBreakdown
    };
  }

  private analyzeMemoryInsights(profile: FirefoxProfileData): ProfileAnalysisResult['memoryInsights'] {
    let allocationEvents = 0;
    let retainedMemoryEvents = 0;
    let fiberSwitches = 0;

    for (const thread of profile.threads) {
      for (const marker of thread.markers.data) {
        switch (marker.type) {
          case 'ALLOCATION':
            allocationEvents++;
            break;
          case 'RETAINED_MEMORY':
            retainedMemoryEvents++;
            break;
          case 'FIBER_SWITCH':
            fiberSwitches++;
            break;
        }
      }
    }

    return {
      allocationEvents,
      retainedMemoryEvents,
      fiberSwitches
    };
  }

  private createEmptyThreadAnalysis(): ThreadAnalysis {
    return {
      name: 'No main thread found',
      isMainThread: false,
      sampleCount: 0,
      executionTimeMs: 0,
      stalledTimeMs: 0,
      suspendedTimeMs: 0,
      gcPauseTimeMs: 0,
      topFunctions: []
    };
  }

  /**
   * Get line-level breakdown for a specific function
   */
  async getLineLevelBreakdown(profilePath: string, functionName: string): Promise<LineLevelBreakdown | null> {
    const profile = await this.loadProfile(profilePath);

    // Search ALL threads for the function (not just main thread)
    let targetThread: FirefoxProfileData['threads'][0] | null = null;
    let funcIndices: number[] = [];
    let fileName = '';

    for (const thread of profile.threads) {
      const indices: number[] = [];

      for (let i = 0; i < thread.funcTable.length; i++) {
        const name = thread.stringArray[thread.funcTable.name[i]];
        if (name === functionName) {
          indices.push(i);
          if (!fileName) {
            fileName = thread.stringArray[thread.funcTable.fileName[i]];
          }
        }
      }

      if (indices.length > 0) {
        targetThread = thread;
        funcIndices = indices;
        break; // Found it in this thread
      }
    }

    if (!targetThread || funcIndices.length === 0) {
      return null;
    }

    const thread = targetThread;

    // Count samples per line
    // We want to show BOTH self-time (leaf frames) AND total-time (all frames)
    // For line-level detail, we'll collect all occurrences but mark which are leaf
    const lineCounts = new Map<number, number>();
    const leafLineCounts = new Map<number, number>();
    let totalSamples = 0;
    let leafSamples = 0;

    // Iterate through all samples
    for (let sampleIdx = 0; sampleIdx < thread.samples.length; sampleIdx++) {
      const stackId = thread.samples.stack[sampleIdx];
      if (stackId === null || stackId === undefined) continue;

      // Check if the leaf frame (top of stack) is our function
      const leafFrameId = thread.stackTable.frame[stackId];
      const leafFuncId = thread.frameTable.func[leafFrameId];
      const isLeaf = funcIndices.includes(leafFuncId);

      if (isLeaf) {
        const lineNumber = thread.frameTable.line[leafFrameId];
        if (lineNumber !== null && lineNumber !== undefined && lineNumber > 0) {
          leafLineCounts.set(lineNumber, (leafLineCounts.get(lineNumber) || 0) + 1);
          leafSamples++;
        }
      }

      // Also walk the entire stack to count total time
      let currentStackId: number | null = stackId;
      const linesInThisSample = new Set<number>(); // Avoid double-counting same line in one sample

      while (currentStackId !== null && currentStackId !== undefined) {
        const frameId = thread.stackTable.frame[currentStackId];
        const funcId = thread.frameTable.func[frameId];

        if (funcIndices.includes(funcId)) {
          const lineNumber = thread.frameTable.line[frameId];
          if (lineNumber !== null && lineNumber !== undefined && lineNumber > 0) {
            if (!linesInThisSample.has(lineNumber)) {
              lineCounts.set(lineNumber, (lineCounts.get(lineNumber) || 0) + 1);
              linesInThisSample.add(lineNumber);
            }
          }
        }

        currentStackId = thread.stackTable.prefix[currentStackId];
      }

      if (linesInThisSample.size > 0) {
        totalSamples++;
      }
    }

    if (totalSamples === 0 && leafSamples === 0) {
      return null;
    }

    // Prefer leaf samples (self-time) if available, otherwise use total samples
    const countsToUse = leafSamples > 0 ? leafLineCounts : lineCounts;
    const samplesToUse = leafSamples > 0 ? leafSamples : totalSamples;

    // Convert to sorted array
    const lines = Array.from(countsToUse.entries())
      .map(([lineNumber, sampleCount]) => ({
        lineNumber,
        sampleCount,
        percentage: (sampleCount / samplesToUse) * 100
      }))
      .sort((a, b) => b.sampleCount - a.sampleCount);

    // Calculate percentage relative to all samples in the profile
    const allSamples = thread.samples.length;
    const percentage = (samplesToUse / allSamples) * 100;

    return {
      functionName,
      fileName,
      totalSamples: samplesToUse,
      percentage,
      lines
    };
  }
}

import { json } from '@sveltejs/kit';
import fs from 'fs-extra';
import path from 'path';

class FirefoxProfileAnalyzer {
  async analyzeProfile(profilePath) {
    const profileData = await this.loadProfile(profilePath);
    return {
      executionMetrics: this.analyzeExecutionMetrics(profileData),
      threadAnalysis: this.analyzeThreads(profileData),
      gcAnalysis: this.analyzeGarbageCollection(profileData),
      performanceHotspots: this.analyzePerformanceHotspots(profileData),
      memoryInsights: this.analyzeMemoryInsights(profileData)
    };
  }
  async analyzeMultipleProfiles(profilePaths) {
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
  async loadProfile(profilePath) {
    if (!await fs.pathExists(profilePath)) {
      throw new Error(`Profile file not found: ${profilePath}`);
    }
    const content = await fs.readFile(profilePath, "utf8");
    try {
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`Invalid JSON in profile file ${profilePath}: ${error}`);
    }
  }
  analyzeExecutionMetrics(profile) {
    const allSamples = profile.threads.flatMap((thread) => thread.samples.time);
    const minTime = Math.min(...allSamples);
    const maxTime = Math.max(...allSamples);
    return {
      totalDurationMs: maxTime - minTime,
      samplingIntervalMs: profile.meta.interval / 1e3,
      // Convert microseconds to milliseconds
      sampleCount: allSamples.length,
      threadsAnalyzed: profile.threads.length
    };
  }
  analyzeThreads(profile) {
    const mainThread = profile.threads.find((t) => t.isMainThread);
    const backgroundThreads = profile.threads.filter((t) => !t.isMainThread);
    return {
      mainThread: mainThread ? this.analyzeThread(mainThread, profile) : this.createEmptyThreadAnalysis(),
      backgroundThreads: backgroundThreads.map((thread) => this.analyzeThread(thread, profile)),
      threadSummary: {
        totalThreads: profile.threads.length,
        activeThreads: profile.threads.filter((t) => t.samples.length > 0).length,
        threadNames: profile.threads.map((t) => t.name)
      }
    };
  }
  analyzeThread(thread, profile) {
    const samples = thread.samples;
    const markers = thread.markers;
    const executionTimeMs = samples.time.length > 0 ? Math.max(...samples.time) - Math.min(...samples.time) : 0;
    const stalledMarkers = markers.data.filter((m) => m.type === "THREAD_STALLED");
    const suspendedMarkers = markers.data.filter((m) => m.type === "THREAD_SUSPENDED");
    const gcMarkers = markers.data.filter((m) => m.type === "GC_PAUSE");
    const stalledTimeMs = this.calculateMarkerDuration(stalledMarkers, markers);
    const suspendedTimeMs = this.calculateMarkerDuration(suspendedMarkers, markers);
    const gcPauseTimeMs = this.calculateMarkerDuration(gcMarkers, markers);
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
  calculateMarkerDuration(markerData, markers) {
    let totalDuration = 0;
    for (let i = 0; i < markerData.length; i++) {
      const startTime = markers.startTime[i] || 0;
      const endTime = markers.endTime[i] || startTime;
      totalDuration += endTime - startTime;
    }
    return totalDuration;
  }
  getTopFunctions(thread, limit) {
    const functionCounts = /* @__PURE__ */ new Map();
    const totalSamples = thread.samples.length;
    for (const stackId of thread.samples.stack) {
      const stack = this.getStackFrames(stackId, thread);
      for (const frame of stack) {
        const funcName = thread.stringArray[thread.funcTable.name[frame.func]] || "unknown";
        functionCounts.set(funcName, (functionCounts.get(funcName) || 0) + 1);
      }
    }
    return Array.from(functionCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name, count]) => ({
      name,
      sampleCount: count,
      percentage: totalSamples > 0 ? count / totalSamples * 100 : 0
    }));
  }
  getStackFrames(stackId, thread) {
    const frames = [];
    let currentStackId = stackId;
    while (currentStackId !== null && currentStackId < thread.stackTable.length) {
      const frameId = thread.stackTable.frame[currentStackId];
      if (frameId < thread.frameTable.length) {
        frames.push({ func: thread.frameTable.func[frameId] });
      }
      currentStackId = thread.stackTable.prefix[currentStackId];
    }
    return frames;
  }
  analyzeGarbageCollection(profile) {
    const allGcMarkers = profile.threads.flatMap(
      (thread) => thread.markers.data.map((marker, index) => ({ marker, index })).filter(({ marker }) => marker.type === "GC_PAUSE").map(({ marker, index }) => ({
        ...marker,
        startTime: thread.markers.startTime[index],
        endTime: thread.markers.endTime[index]
      }))
    );
    const pauseDurations = allGcMarkers.map((gc) => (gc.endTime || gc.startTime) - gc.startTime);
    const totalPauseTime = pauseDurations.reduce((sum, duration) => sum + duration, 0);
    const maxPauseMs = pauseDurations.reduce((max, duration) => Math.max(max, duration), 0);
    const gcTriggers = {};
    allGcMarkers.forEach((gc) => {
      const trigger = gc.gc_by || "unknown";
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
  analyzePerformanceHotspots(profile) {
    const functionStats = /* @__PURE__ */ new Map();
    const categoryStats = /* @__PURE__ */ new Map();
    let totalSamples = 0;
    for (const thread of profile.threads) {
      totalSamples += thread.samples.length;
      for (const stackId of thread.samples.stack) {
        const frames = this.getStackFrames(stackId, thread);
        for (const frame of frames) {
          const funcName = thread.stringArray[thread.funcTable.name[frame.func]] || "unknown";
          const fileName = thread.stringArray[thread.funcTable.fileName[frame.func]] || "unknown";
          const categoryId = thread.frameTable.category[frame.func] || 0;
          const categoryName = profile.meta.categories[categoryId]?.name || "unknown";
          const existing = functionStats.get(funcName) || { count: 0, fileName, category: categoryName };
          existing.count++;
          functionStats.set(funcName, existing);
          categoryStats.set(categoryName, (categoryStats.get(categoryName) || 0) + 1);
        }
      }
    }
    const topFunctions = Array.from(functionStats.entries()).sort((a, b) => b[1].count - a[1].count).slice(0, 100).map(([name, stats]) => ({
      name,
      fileName: stats.fileName,
      sampleCount: stats.count,
      percentage: totalSamples > 0 ? stats.count / totalSamples * 100 : 0,
      category: stats.category
    }));
    const categoryBreakdown = Object.fromEntries(categoryStats.entries());
    return {
      topFunctions,
      categoryBreakdown
    };
  }
  analyzeMemoryInsights(profile) {
    let allocationEvents = 0;
    let retainedMemoryEvents = 0;
    let fiberSwitches = 0;
    for (const thread of profile.threads) {
      for (const marker of thread.markers.data) {
        switch (marker.type) {
          case "ALLOCATION":
            allocationEvents++;
            break;
          case "RETAINED_MEMORY":
            retainedMemoryEvents++;
            break;
          case "FIBER_SWITCH":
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
  createEmptyThreadAnalysis() {
    return {
      name: "No main thread found",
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
  async getLineLevelBreakdown(profilePath, functionName) {
    const profile = await this.loadProfile(profilePath);
    let targetThread = null;
    let funcIndices = [];
    let fileName = "";
    for (const thread2 of profile.threads) {
      const indices = [];
      for (let i = 0; i < thread2.funcTable.length; i++) {
        const name = thread2.stringArray[thread2.funcTable.name[i]];
        if (name === functionName) {
          indices.push(i);
          if (!fileName) {
            fileName = thread2.stringArray[thread2.funcTable.fileName[i]];
          }
        }
      }
      if (indices.length > 0) {
        targetThread = thread2;
        funcIndices = indices;
        break;
      }
    }
    if (!targetThread || funcIndices.length === 0) {
      return null;
    }
    const thread = targetThread;
    const lineCounts = /* @__PURE__ */ new Map();
    const leafLineCounts = /* @__PURE__ */ new Map();
    let totalSamples = 0;
    let leafSamples = 0;
    for (let sampleIdx = 0; sampleIdx < thread.samples.length; sampleIdx++) {
      const stackId = thread.samples.stack[sampleIdx];
      if (stackId === null || stackId === void 0) continue;
      const leafFrameId = thread.stackTable.frame[stackId];
      const leafFuncId = thread.frameTable.func[leafFrameId];
      const isLeaf = funcIndices.includes(leafFuncId);
      if (isLeaf) {
        const lineNumber = thread.frameTable.line[leafFrameId];
        if (lineNumber !== null && lineNumber !== void 0 && lineNumber > 0) {
          leafLineCounts.set(lineNumber, (leafLineCounts.get(lineNumber) || 0) + 1);
          leafSamples++;
        }
      }
      let currentStackId = stackId;
      const linesInThisSample = /* @__PURE__ */ new Set();
      while (currentStackId !== null && currentStackId !== void 0) {
        const frameId = thread.stackTable.frame[currentStackId];
        const funcId = thread.frameTable.func[frameId];
        if (funcIndices.includes(funcId)) {
          const lineNumber = thread.frameTable.line[frameId];
          if (lineNumber !== null && lineNumber !== void 0 && lineNumber > 0) {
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
    const countsToUse = leafSamples > 0 ? leafLineCounts : lineCounts;
    const samplesToUse = leafSamples > 0 ? leafSamples : totalSamples;
    const lines = Array.from(countsToUse.entries()).map(([lineNumber, sampleCount]) => ({
      lineNumber,
      sampleCount,
      percentage: sampleCount / samplesToUse * 100
    })).sort((a, b) => b.sampleCount - a.sampleCount);
    const allSamples = thread.samples.length;
    const percentage = samplesToUse / allSamples * 100;
    return {
      functionName,
      fileName,
      totalSamples: samplesToUse,
      percentage,
      lines
    };
  }
}
const GET = async ({ url }) => {
  const profilePath = url.searchParams.get("profile");
  const functionName = url.searchParams.get("function");
  if (!profilePath || !functionName) {
    return json({ error: "Missing profile or function parameter" }, { status: 400 });
  }
  try {
    const workspacePath = process.cwd();
    const fullProfilePath = path.isAbsolute(profilePath) ? profilePath : path.join(workspacePath, profilePath);
    console.log("Looking for profile at:", fullProfilePath);
    console.log("Profile path param:", profilePath);
    console.log("Function name:", functionName);
    if (!await fs.pathExists(fullProfilePath)) {
      return json({
        error: "Profile file not found",
        details: {
          profilePath,
          fullProfilePath,
          workspacePath
        }
      }, { status: 404 });
    }
    const analyzer = new FirefoxProfileAnalyzer();
    const breakdown = await analyzer.getLineLevelBreakdown(fullProfilePath, functionName);
    if (!breakdown) {
      return json({ error: "Function not found in profile" }, { status: 404 });
    }
    return json(breakdown);
  } catch (error) {
    console.error("Error getting function details:", error);
    return json({ error: "Failed to analyze function" }, { status: 500 });
  }
};

export { GET };
//# sourceMappingURL=_server.ts-Bi8h24Ug.js.map

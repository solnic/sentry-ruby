import fs from 'fs-extra';

/**
 * Chrome DevTools .cpuprofile format
 */
export interface ChromeProfileData {
  nodes: Array<{
    id: number;
    callFrame: {
      functionName: string;
      scriptId: string;
      url: string;
      lineNumber: number;
      columnNumber: number;
    };
    hitCount?: number;
    children?: number[];
    positionTicks?: Array<{
      line: number;
      ticks: number;
    }>;
  }>;
  samples: number[];
  timeDeltas: number[];
  startTime: number;
  endTime: number;
}

/**
 * Analysis result interface (compatible with Firefox analyzer)
 */
export interface ProfileAnalysisResult {
  executionMetrics: {
    totalDurationMs: number;
    samplingIntervalMs: number;
    sampleCount: number;
    threadsAnalyzed: number;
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
}

/**
 * Analyzes Chrome DevTools .cpuprofile files
 */
export class ChromeProfileAnalyzer {
  /**
   * Analyze a Chrome .cpuprofile file
   */
  async analyzeProfile(profilePath: string): Promise<ProfileAnalysisResult> {
    const profileData = await this.loadProfile(profilePath);

    return {
      executionMetrics: this.analyzeExecutionMetrics(profileData),
      performanceHotspots: this.analyzePerformanceHotspots(profileData)
    };
  }

  /**
   * Load and parse Chrome profile
   */
  private async loadProfile(profilePath: string): Promise<ChromeProfileData> {
    const content = await fs.readFile(profilePath, 'utf8');
    return JSON.parse(content);
  }

  /**
   * Analyze execution metrics
   */
  private analyzeExecutionMetrics(profile: ChromeProfileData) {
    const totalDurationMs = (profile.endTime - profile.startTime) / 1000; // Convert microseconds to ms
    const sampleCount = profile.samples.length;
    
    // Calculate average sampling interval
    let totalInterval = 0;
    for (const delta of profile.timeDeltas) {
      totalInterval += delta;
    }
    const samplingIntervalMs = sampleCount > 0 ? (totalInterval / sampleCount) / 1000 : 0;

    return {
      totalDurationMs,
      samplingIntervalMs,
      sampleCount,
      threadsAnalyzed: 1 // Chrome profiles are single-threaded
    };
  }

  /**
   * Analyze performance hotspots
   */
  private analyzePerformanceHotspots(profile: ChromeProfileData) {
    // Count samples per node
    const nodeSampleCounts = new Map<number, number>();
    
    for (const nodeId of profile.samples) {
      const count = nodeSampleCounts.get(nodeId) || 0;
      nodeSampleCounts.set(nodeId, count + 1);
    }

    // Build node lookup
    const nodeMap = new Map<number, ChromeProfileData['nodes'][0]>();
    for (const node of profile.nodes) {
      nodeMap.set(node.id, node);
    }

    // Calculate top functions
    const functionStats: Array<{
      name: string;
      fileName: string;
      sampleCount: number;
      percentage: number;
      category: string;
    }> = [];

    const totalSamples = profile.samples.length;

    for (const [nodeId, sampleCount] of nodeSampleCounts.entries()) {
      const node = nodeMap.get(nodeId);
      if (!node) continue;

      const percentage = (sampleCount / totalSamples) * 100;
      
      functionStats.push({
        name: node.callFrame.functionName || '(anonymous)',
        fileName: node.callFrame.url || '(unknown)',
        sampleCount,
        percentage,
        category: this.categorizeFunction(node.callFrame.url)
      });
    }

    // Sort by sample count (descending)
    functionStats.sort((a, b) => b.sampleCount - a.sampleCount);

    // Take top 20
    const topFunctions = functionStats.slice(0, 20);

    // Calculate category breakdown
    const categoryBreakdown: { [category: string]: number } = {};
    for (const func of functionStats) {
      categoryBreakdown[func.category] = (categoryBreakdown[func.category] || 0) + func.sampleCount;
    }

    return {
      topFunctions,
      categoryBreakdown
    };
  }

  /**
   * Categorize function based on file path
   */
  private categorizeFunction(url: string): string {
    if (!url || url === '(unknown)') return 'unknown';
    
    if (url.includes('node_modules')) return 'dependencies';
    if (url.includes('node:') || url.startsWith('internal/')) return 'runtime';
    if (url.includes('/lib/') || url.includes('/src/')) return 'application';
    if (url.includes('test') || url.includes('spec')) return 'test';
    
    return 'other';
  }

  /**
   * Get line-level breakdown for a specific function
   */
  async getLineLevelBreakdown(
    profilePath: string,
    functionName: string
  ): Promise<Array<{ lineNumber: number; sampleCount: number; percentage: number }>> {
    const profile = await this.loadProfile(profilePath);
    
    // Find nodes matching the function name
    const matchingNodes = profile.nodes.filter(
      node => node.callFrame.functionName === functionName
    );

    if (matchingNodes.length === 0) {
      return [];
    }

    // Aggregate position ticks across all matching nodes
    const lineCounts = new Map<number, number>();
    let totalTicks = 0;

    for (const node of matchingNodes) {
      if (node.positionTicks) {
        for (const tick of node.positionTicks) {
          const count = lineCounts.get(tick.line) || 0;
          lineCounts.set(tick.line, count + tick.ticks);
          totalTicks += tick.ticks;
        }
      }
    }

    // Convert to array and calculate percentages
    const breakdown: Array<{ lineNumber: number; sampleCount: number; percentage: number }> = [];
    
    for (const [lineNumber, sampleCount] of lineCounts.entries()) {
      breakdown.push({
        lineNumber,
        sampleCount,
        percentage: (sampleCount / totalTicks) * 100
      });
    }

    // Sort by sample count (descending)
    breakdown.sort((a, b) => b.sampleCount - a.sampleCount);

    return breakdown;
  }

  /**
   * Filter profile by pattern (for focusing on specific code paths)
   */
  async filterProfile(
    profilePath: string,
    patterns: string[]
  ): Promise<ProfileAnalysisResult> {
    const profile = await this.loadProfile(profilePath);
    
    // Create regex patterns
    const regexPatterns = patterns.map(p => new RegExp(p));

    // Filter nodes that match any pattern
    const matchingNodeIds = new Set<number>();
    
    for (const node of profile.nodes) {
      const functionName = node.callFrame.functionName || '';
      const fileName = node.callFrame.url || '';
      
      for (const pattern of regexPatterns) {
        if (pattern.test(functionName) || pattern.test(fileName)) {
          matchingNodeIds.add(node.id);
          break;
        }
      }
    }

    // Filter samples to only include matching nodes
    const filteredSamples = profile.samples.filter(nodeId => matchingNodeIds.has(nodeId));
    const filteredTimeDeltas = profile.timeDeltas.filter((_, i) => matchingNodeIds.has(profile.samples[i]));

    // Create filtered profile
    const filteredProfile: ChromeProfileData = {
      ...profile,
      samples: filteredSamples,
      timeDeltas: filteredTimeDeltas
    };

    // Analyze filtered profile
    return {
      executionMetrics: this.analyzeExecutionMetrics(filteredProfile),
      performanceHotspots: this.analyzePerformanceHotspots(filteredProfile)
    };
  }
}


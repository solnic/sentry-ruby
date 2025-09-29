import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import { ChromeProfileAnalyzer } from '../../src/core/chrome-profile-analyzer.js';

describe('ChromeProfileAnalyzer', () => {
  const testDir = path.join(__dirname, '../tmp/chrome-analyzer-tests');
  const analyzer = new ChromeProfileAnalyzer();

  beforeEach(async () => {
    await fs.ensureDir(testDir);
  });

  afterEach(async () => {
    await fs.remove(testDir);
  });

  describe('analyzeProfile', () => {
    it('should analyze a simple Chrome profile', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'main',
              scriptId: '1',
              url: 'app.js',
              lineNumber: 10,
              columnNumber: 0
            },
            hitCount: 5
          },
          {
            id: 2,
            callFrame: {
              functionName: 'helper',
              scriptId: '1',
              url: 'app.js',
              lineNumber: 20,
              columnNumber: 0
            },
            hitCount: 3
          }
        ],
        samples: [1, 1, 1, 1, 1, 2, 2, 2],
        timeDeltas: [0, 1000, 1000, 1000, 1000, 1000, 1000, 1000],
        startTime: 0,
        endTime: 7000000 // 7 seconds in microseconds
      };

      const profilePath = path.join(testDir, 'profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const result = await analyzer.analyzeProfile(profilePath);

      // Check execution metrics
      expect(result.executionMetrics.totalDurationMs).toBe(7000);
      expect(result.executionMetrics.sampleCount).toBe(8);
      expect(result.executionMetrics.threadsAnalyzed).toBe(1);

      // Check hotspots
      expect(result.performanceHotspots.topFunctions).toHaveLength(2);
      expect(result.performanceHotspots.topFunctions[0].name).toBe('main');
      expect(result.performanceHotspots.topFunctions[0].sampleCount).toBe(5);
      expect(result.performanceHotspots.topFunctions[0].percentage).toBeCloseTo(62.5, 1);
      
      expect(result.performanceHotspots.topFunctions[1].name).toBe('helper');
      expect(result.performanceHotspots.topFunctions[1].sampleCount).toBe(3);
      expect(result.performanceHotspots.topFunctions[1].percentage).toBeCloseTo(37.5, 1);
    });

    it('should handle anonymous functions', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: '',
              scriptId: '1',
              url: 'app.js',
              lineNumber: 10,
              columnNumber: 0
            }
          }
        ],
        samples: [1, 1, 1],
        timeDeltas: [0, 1000, 1000],
        startTime: 0,
        endTime: 2000000
      };

      const profilePath = path.join(testDir, 'anon-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const result = await analyzer.analyzeProfile(profilePath);

      expect(result.performanceHotspots.topFunctions[0].name).toBe('(anonymous)');
    });

    it('should categorize functions correctly', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'appFunc',
              scriptId: '1',
              url: '/src/app.js',
              lineNumber: 10,
              columnNumber: 0
            }
          },
          {
            id: 2,
            callFrame: {
              functionName: 'depFunc',
              scriptId: '2',
              url: '/node_modules/lib/index.js',
              lineNumber: 20,
              columnNumber: 0
            }
          },
          {
            id: 3,
            callFrame: {
              functionName: 'runtimeFunc',
              scriptId: '3',
              url: 'node:internal/process',
              lineNumber: 30,
              columnNumber: 0
            }
          }
        ],
        samples: [1, 2, 3],
        timeDeltas: [0, 1000, 1000],
        startTime: 0,
        endTime: 2000000
      };

      const profilePath = path.join(testDir, 'categorized-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const result = await analyzer.analyzeProfile(profilePath);

      expect(result.performanceHotspots.categoryBreakdown).toHaveProperty('application');
      expect(result.performanceHotspots.categoryBreakdown).toHaveProperty('dependencies');
      expect(result.performanceHotspots.categoryBreakdown).toHaveProperty('runtime');
    });
  });

  describe('getLineLevelBreakdown', () => {
    it('should return line-level breakdown for a function', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'targetFunc',
              scriptId: '1',
              url: 'app.js',
              lineNumber: 10,
              columnNumber: 0
            },
            positionTicks: [
              { line: 12, ticks: 5 },
              { line: 15, ticks: 3 },
              { line: 18, ticks: 2 }
            ]
          }
        ],
        samples: [1],
        timeDeltas: [0],
        startTime: 0,
        endTime: 1000000
      };

      const profilePath = path.join(testDir, 'line-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const breakdown = await analyzer.getLineLevelBreakdown(profilePath, 'targetFunc');

      expect(breakdown).toHaveLength(3);
      expect(breakdown[0].lineNumber).toBe(12);
      expect(breakdown[0].sampleCount).toBe(5);
      expect(breakdown[0].percentage).toBeCloseTo(50, 1);
      
      expect(breakdown[1].lineNumber).toBe(15);
      expect(breakdown[1].sampleCount).toBe(3);
      
      expect(breakdown[2].lineNumber).toBe(18);
      expect(breakdown[2].sampleCount).toBe(2);
    });

    it('should return empty array for non-existent function', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'otherFunc',
              scriptId: '1',
              url: 'app.js',
              lineNumber: 10,
              columnNumber: 0
            }
          }
        ],
        samples: [1],
        timeDeltas: [0],
        startTime: 0,
        endTime: 1000000
      };

      const profilePath = path.join(testDir, 'no-match-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const breakdown = await analyzer.getLineLevelBreakdown(profilePath, 'nonExistent');

      expect(breakdown).toHaveLength(0);
    });
  });

  describe('filterProfile', () => {
    it('should filter profile by function name pattern', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'sentry_capture',
              scriptId: '1',
              url: 'sentry.js',
              lineNumber: 10,
              columnNumber: 0
            }
          },
          {
            id: 2,
            callFrame: {
              functionName: 'other_function',
              scriptId: '2',
              url: 'app.js',
              lineNumber: 20,
              columnNumber: 0
            }
          }
        ],
        samples: [1, 1, 2, 2, 2],
        timeDeltas: [0, 1000, 1000, 1000, 1000],
        startTime: 0,
        endTime: 4000000
      };

      const profilePath = path.join(testDir, 'filter-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const result = await analyzer.filterProfile(profilePath, ['sentry_.*']);

      // Should only include samples from sentry_capture
      expect(result.executionMetrics.sampleCount).toBe(2);
      expect(result.performanceHotspots.topFunctions).toHaveLength(1);
      expect(result.performanceHotspots.topFunctions[0].name).toBe('sentry_capture');
    });

    it('should filter by file name pattern', async () => {
      const profile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'func1',
              scriptId: '1',
              url: '/src/sentry/client.js',
              lineNumber: 10,
              columnNumber: 0
            }
          },
          {
            id: 2,
            callFrame: {
              functionName: 'func2',
              scriptId: '2',
              url: '/src/app/main.js',
              lineNumber: 20,
              columnNumber: 0
            }
          }
        ],
        samples: [1, 1, 2],
        timeDeltas: [0, 1000, 1000],
        startTime: 0,
        endTime: 2000000
      };

      const profilePath = path.join(testDir, 'file-filter-profile.cpuprofile');
      await fs.writeJson(profilePath, profile);

      const result = await analyzer.filterProfile(profilePath, ['/sentry/']);

      expect(result.executionMetrics.sampleCount).toBe(2);
      expect(result.performanceHotspots.topFunctions[0].name).toBe('func1');
    });
  });
});


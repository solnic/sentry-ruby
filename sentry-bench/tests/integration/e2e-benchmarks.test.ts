import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import { BenchCommand } from '../../src/cli/commands/bench.js';
import { detectFormat } from '../../src/core/profile-format-detector.js';

describe('E2E Benchmark Tests', () => {
  const testWorkspace = path.join(__dirname, '../tmp/e2e-tests');
  const fixturesDir = path.join(__dirname, '../fixtures');
  const resultsDir = path.join(testWorkspace, 'results');

  beforeEach(async () => {
    await fs.ensureDir(testWorkspace);
    await fs.ensureDir(resultsDir);
    
    // Copy benchmark fixtures to workspace
    await fs.copy(
      path.join(fixturesDir, 'benchmarks'),
      path.join(testWorkspace, 'benchmarks')
    );
  });

  afterEach(async () => {
    await fs.remove(testWorkspace);
  });

  describe('JavaScript Benchmarks', () => {
    it('should run JavaScript benchmark with Node.js CPU profiler and generate .cpuprofile', async () => {
      const configPath = path.join(fixturesDir, 'javascript-bench.yml');
      const benchCommand = new BenchCommand();

      await benchCommand.execute({
        configPath,
        workspace: testWorkspace,
        outputDir: resultsDir
      });

      // Check that results directory was created
      expect(await fs.pathExists(resultsDir)).toBe(true);

      // Check for .cpuprofile files
      const files = await fs.readdir(resultsDir, { recursive: true });
      const cpuprofiles = files.filter((f: string) => f.endsWith('.cpuprofile'));
      
      expect(cpuprofiles.length).toBeGreaterThan(0);

      // Verify the profile format
      const profilePath = path.join(resultsDir, cpuprofiles[0]);
      const format = await detectFormat(profilePath);
      expect(format).toBe('chrome');

      // Verify profile structure
      const profile = await fs.readJson(profilePath);
      expect(profile).toHaveProperty('nodes');
      expect(profile).toHaveProperty('samples');
      expect(Array.isArray(profile.nodes)).toBe(true);
      expect(Array.isArray(profile.samples)).toBe(true);
    }, 30000); // 30 second timeout
  });

  describe('Ruby Benchmarks', () => {
    it('should run Ruby benchmark without profiling', async () => {
      const configPath = path.join(fixturesDir, 'ruby-bench.yml');
      const benchCommand = new BenchCommand();

      await benchCommand.execute({
        configPath,
        workspace: testWorkspace,
        outputDir: resultsDir
      });

      // Check that results directory was created
      expect(await fs.pathExists(resultsDir)).toBe(true);

      // Ruby benchmark without profiler should complete successfully
      // (no profiles generated, just execution)
    }, 30000);
  });

  describe('Python Benchmarks', () => {
    it('should run Python benchmark without profiling', async () => {
      const configPath = path.join(fixturesDir, 'python-bench.yml');
      const benchCommand = new BenchCommand();

      await benchCommand.execute({
        configPath,
        workspace: testWorkspace,
        outputDir: resultsDir
      });

      // Check that results directory was created
      expect(await fs.pathExists(resultsDir)).toBe(true);

      // Python benchmark without profiler should complete successfully
      // (no profiles generated, just execution)
    }, 30000);
  });

  describe('Format Conversion', () => {
    it('should auto-convert Firefox profiles to Chrome format', async () => {
      // Create a Firefox profile in the results directory
      const firefoxProfile = {
        meta: { product: 'Firefox' },
        threads: [
          {
            name: 'Main Thread',
            samples: { stack: [0, 1], time: [0, 100] },
            stackTable: { frame: [0, 1] },
            frameTable: { func: [0, 1], length: 2 },
            funcTable: {
              name: [0, 1],
              fileName: [2, 2],
              lineNumber: [10, 20]
            },
            stringTable: ['main', 'helper', 'app.js']
          }
        ]
      };

      const firefoxPath = path.join(resultsDir, 'firefox-profile.json');
      await fs.writeJson(firefoxPath, firefoxProfile);

      // Import and use the converter
      const { convertFirefoxToChrome } = await import('../../src/core/profile-converter.js');
      const chromePath = path.join(resultsDir, 'chrome-profile.cpuprofile');
      
      await convertFirefoxToChrome(firefoxPath, chromePath);

      // Verify conversion
      expect(await fs.pathExists(chromePath)).toBe(true);
      
      const format = await detectFormat(chromePath);
      expect(format).toBe('chrome');

      const chromeProfile = await fs.readJson(chromePath);
      expect(chromeProfile).toHaveProperty('nodes');
      expect(chromeProfile).toHaveProperty('samples');
      expect(chromeProfile).toHaveProperty('timeDeltas');
    });
  });
});


import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import {
  convertFirefoxToChrome,
  needsConversion,
  getConvertedProfilePath
} from '../../src/core/profile-converter.js';

describe('ProfileConverter', () => {
  const testDir = path.join(__dirname, '../tmp/converter-tests');

  beforeEach(async () => {
    await fs.ensureDir(testDir);
  });

  afterEach(async () => {
    await fs.remove(testDir);
  });

  describe('convertFirefoxToChrome', () => {
    it('should convert a simple Firefox profile to Chrome format', async () => {
      const firefoxProfile = {
        meta: {
          product: 'Firefox',
          interval: 1
        },
        threads: [
          {
            name: 'Main Thread',
            samples: {
              stack: [0, 1, 2],
              time: [0, 100, 200]
            },
            stackTable: {
              frame: [0, 1, 2]
            },
            frameTable: {
              func: [0, 1, 2],
              length: 3
            },
            funcTable: {
              name: [0, 1, 2],
              fileName: [3, 3, 3],
              lineNumber: [10, 20, 30]
            },
            stringTable: ['main', 'helper', 'process', 'app.js']
          }
        ]
      };

      const inputPath = path.join(testDir, 'firefox.json');
      const outputPath = path.join(testDir, 'chrome.cpuprofile');

      await fs.writeJson(inputPath, firefoxProfile);
      await convertFirefoxToChrome(inputPath, outputPath);

      // Verify output file exists
      expect(await fs.pathExists(outputPath)).toBe(true);

      // Verify output structure
      const chromeProfile = await fs.readJson(outputPath);
      expect(chromeProfile).toHaveProperty('nodes');
      expect(chromeProfile).toHaveProperty('samples');
      expect(chromeProfile).toHaveProperty('timeDeltas');
      expect(chromeProfile).toHaveProperty('startTime');
      expect(chromeProfile).toHaveProperty('endTime');

      // Verify nodes
      expect(Array.isArray(chromeProfile.nodes)).toBe(true);
      expect(chromeProfile.nodes.length).toBeGreaterThan(0);
      expect(chromeProfile.nodes[0]).toHaveProperty('callFrame');
      expect(chromeProfile.nodes[0].callFrame).toHaveProperty('functionName');

      // Verify samples
      expect(Array.isArray(chromeProfile.samples)).toBe(true);
      expect(chromeProfile.samples.length).toBeGreaterThan(0);
    });

    it('should use cached conversion if output already exists', async () => {
      const firefoxProfile = {
        threads: [
          {
            samples: { stack: [0], time: [0] },
            stackTable: { frame: [0] },
            frameTable: { func: [0], length: 1 },
            funcTable: { name: [0], fileName: [1], lineNumber: [10] },
            stringTable: ['main', 'app.js']
          }
        ]
      };

      const inputPath = path.join(testDir, 'firefox2.json');
      const outputPath = path.join(testDir, 'chrome2.cpuprofile');

      await fs.writeJson(inputPath, firefoxProfile);

      // Create a dummy output file
      await fs.writeJson(outputPath, { cached: true });

      // Convert should use cached version
      await convertFirefoxToChrome(inputPath, outputPath);

      // Verify cached file is still there
      const result = await fs.readJson(outputPath);
      expect(result).toEqual({ cached: true });
    });

    it('should throw error if input file does not exist', async () => {
      const inputPath = path.join(testDir, 'does-not-exist.json');
      const outputPath = path.join(testDir, 'output.cpuprofile');

      await expect(convertFirefoxToChrome(inputPath, outputPath)).rejects.toThrow(
        'Input profile file not found'
      );
    });
  });

  describe('needsConversion', () => {
    it('should return true for Firefox profile when target is Chrome', async () => {
      const firefoxProfile = {
        threads: [
          {
            stackTable: {},
            frameTable: {},
            stringTable: []
          }
        ]
      };

      const profilePath = path.join(testDir, 'firefox3.json');
      await fs.writeJson(profilePath, firefoxProfile);

      const needs = await needsConversion(profilePath, 'chrome');
      expect(needs).toBe(true);
    });

    it('should return false for Chrome profile when target is Chrome', async () => {
      const chromeProfile = {
        nodes: [{ id: 1, callFrame: { functionName: 'main' } }],
        samples: [1],
        timeDeltas: [0]
      };

      const profilePath = path.join(testDir, 'chrome3.cpuprofile');
      await fs.writeJson(profilePath, chromeProfile);

      const needs = await needsConversion(profilePath, 'chrome');
      expect(needs).toBe(false);
    });
  });

  describe('getConvertedProfilePath', () => {
    it('should generate correct path for Chrome conversion', () => {
      const originalPath = '/path/to/profile.json';
      const convertedPath = getConvertedProfilePath(originalPath, 'chrome');
      
      expect(convertedPath).toBe('/path/to/profile_converted.cpuprofile');
    });

    it('should generate correct path for Firefox conversion', () => {
      const originalPath = '/path/to/profile.cpuprofile';
      const convertedPath = getConvertedProfilePath(originalPath, 'firefox');
      
      expect(convertedPath).toBe('/path/to/profile_converted.json');
    });
  });
});


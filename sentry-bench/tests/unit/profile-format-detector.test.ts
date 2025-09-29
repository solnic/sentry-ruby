import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import { detectFormat, getFormatExtension } from '../../src/core/profile-format-detector.js';

describe('ProfileFormatDetector', () => {
  const testDir = path.join(__dirname, '../tmp/format-detector-tests');

  beforeEach(async () => {
    await fs.ensureDir(testDir);
  });

  afterEach(async () => {
    await fs.remove(testDir);
  });

  describe('detectFormat', () => {
    it('should detect Firefox profile format', async () => {
      const firefoxProfile = {
        meta: {
          product: 'Firefox',
          interval: 1
        },
        threads: [
          {
            name: 'Main Thread',
            samples: { stack: [0, 1, 2] },
            stackTable: { frame: [0, 1, 2] },
            frameTable: { func: [0, 1, 2] },
            funcTable: { name: [0, 1, 2] },
            stringTable: ['func1', 'func2', 'func3']
          }
        ]
      };

      const profilePath = path.join(testDir, 'firefox-profile.json');
      await fs.writeJson(profilePath, firefoxProfile);

      const format = await detectFormat(profilePath);
      expect(format).toBe('firefox');
    });

    it('should detect Chrome profile format', async () => {
      const chromeProfile = {
        nodes: [
          {
            id: 1,
            callFrame: {
              functionName: 'main',
              url: 'file.js',
              lineNumber: 10
            }
          }
        ],
        samples: [1, 1, 1],
        timeDeltas: [0, 100, 100],
        startTime: 1000,
        endTime: 1300
      };

      const profilePath = path.join(testDir, 'chrome-profile.cpuprofile');
      await fs.writeJson(profilePath, chromeProfile);

      const format = await detectFormat(profilePath);
      expect(format).toBe('chrome');
    });

    it('should return unknown for invalid JSON', async () => {
      const profilePath = path.join(testDir, 'invalid.json');
      await fs.writeFile(profilePath, 'not valid json{');

      const format = await detectFormat(profilePath);
      expect(format).toBe('unknown');
    });

    it('should return unknown for unrecognized format', async () => {
      const unknownProfile = {
        someField: 'someValue',
        anotherField: 123
      };

      const profilePath = path.join(testDir, 'unknown.json');
      await fs.writeJson(profilePath, unknownProfile);

      const format = await detectFormat(profilePath);
      expect(format).toBe('unknown');
    });

    it('should throw error for non-existent file', async () => {
      const profilePath = path.join(testDir, 'does-not-exist.json');

      const format = await detectFormat(profilePath);
      expect(format).toBe('unknown');
    });
  });

  describe('getFormatExtension', () => {
    it('should return .json for firefox format', () => {
      expect(getFormatExtension('firefox')).toBe('.json');
    });

    it('should return .cpuprofile for chrome format', () => {
      expect(getFormatExtension('chrome')).toBe('.cpuprofile');
    });

    it('should return .json for unknown format', () => {
      expect(getFormatExtension('unknown')).toBe('.json');
    });
  });
});


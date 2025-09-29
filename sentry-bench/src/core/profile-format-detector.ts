import fs from 'fs-extra';

/**
 * Supported profile formats
 */
export type ProfileFormat = 'firefox' | 'chrome' | 'unknown';

/**
 * Firefox profile structure markers
 */
interface FirefoxProfile {
  meta?: {
    product?: string;
    interval?: number;
  };
  threads?: Array<{
    name?: string;
    samples?: any;
    stackTable?: any;
    frameTable?: any;
  }>;
}

/**
 * Chrome DevTools profile structure markers
 */
interface ChromeProfile {
  nodes?: Array<{
    id?: number;
    callFrame?: {
      functionName?: string;
      url?: string;
    };
  }>;
  samples?: number[];
  timeDeltas?: number[];
  startTime?: number;
  endTime?: number;
}

/**
 * Detects the format of a profile file by examining its structure
 * 
 * @param filePath - Path to the profile file
 * @returns The detected profile format
 */
export async function detectFormat(filePath: string): Promise<ProfileFormat> {
  try {
    // Check if file exists
    if (!await fs.pathExists(filePath)) {
      throw new Error(`Profile file not found: ${filePath}`);
    }

    // Read file content
    const content = await fs.readFile(filePath, 'utf8');
    
    // Try to parse as JSON
    let profile: any;
    try {
      profile = JSON.parse(content);
    } catch (error) {
      // Not valid JSON
      return 'unknown';
    }

    // Check for Firefox format markers
    if (isFirefoxProfile(profile)) {
      return 'firefox';
    }

    // Check for Chrome format markers
    if (isChromeProfile(profile)) {
      return 'chrome';
    }

    // Unknown format
    return 'unknown';
  } catch (error) {
    console.error(`Error detecting profile format: ${error}`);
    return 'unknown';
  }
}

/**
 * Checks if a profile object matches Firefox profiler format
 */
function isFirefoxProfile(profile: any): boolean {
  const firefoxProfile = profile as FirefoxProfile;
  
  // Firefox profiles have a threads array with specific structure
  if (Array.isArray(firefoxProfile.threads)) {
    const firstThread = firefoxProfile.threads[0];
    if (firstThread) {
      // Check for Firefox-specific fields
      return (
        'stackTable' in firstThread ||
        'frameTable' in firstThread ||
        'stringTable' in firstThread
      );
    }
  }

  // Check for meta.product field (Firefox profiler specific)
  if (firefoxProfile.meta?.product) {
    return true;
  }

  return false;
}

/**
 * Checks if a profile object matches Chrome DevTools .cpuprofile format
 */
function isChromeProfile(profile: any): boolean {
  const chromeProfile = profile as ChromeProfile;
  
  // Chrome profiles have nodes, samples, and timeDeltas arrays
  if (Array.isArray(chromeProfile.nodes) && Array.isArray(chromeProfile.samples)) {
    // Check for Chrome-specific structure
    const firstNode = chromeProfile.nodes[0];
    if (firstNode && 'callFrame' in firstNode) {
      return true;
    }
  }

  // Check for startTime/endTime (Chrome specific)
  if (typeof chromeProfile.startTime === 'number' && typeof chromeProfile.endTime === 'number') {
    return true;
  }

  return false;
}

/**
 * Gets the file extension hint for a profile format
 */
export function getFormatExtension(format: ProfileFormat): string {
  switch (format) {
    case 'firefox':
      return '.json';
    case 'chrome':
      return '.cpuprofile';
    default:
      return '.json';
  }
}


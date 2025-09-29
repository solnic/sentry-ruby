import { spawn } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';

/**
 * Checks if speedscope CLI is available
 */
export async function isSpeedscopeAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn('npx', ['speedscope', '--version'], {
      stdio: 'pipe'
    });

    child.on('close', (code) => {
      resolve(code === 0);
    });

    child.on('error', () => {
      resolve(false);
    });
  });
}

/**
 * Converts a Firefox profiler JSON file to Chrome DevTools .cpuprofile format
 * using speedscope CLI
 * 
 * @param inputPath - Path to Firefox profile JSON file
 * @param outputPath - Path where Chrome .cpuprofile should be saved
 * @returns Promise that resolves when conversion is complete
 */
export async function convertFirefoxToChrome(
  inputPath: string,
  outputPath: string
): Promise<void> {
  // Check if input file exists
  if (!await fs.pathExists(inputPath)) {
    throw new Error(`Input profile file not found: ${inputPath}`);
  }

  // Check if output already exists (caching)
  if (await fs.pathExists(outputPath)) {
    console.log(chalk.gray(`  → Using cached converted profile: ${path.basename(outputPath)}`));
    return;
  }

  // Check if speedscope is available
  const speedscopeAvailable = await isSpeedscopeAvailable();
  if (!speedscopeAvailable) {
    throw new Error(
      'speedscope CLI is not available. Please install it:\n' +
      '  npm install -g speedscope\n' +
      'Or ensure it can be run via npx.'
    );
  }

  console.log(chalk.blue(`  → Converting Firefox profile to Chrome format...`));
  console.log(chalk.gray(`    Input: ${path.basename(inputPath)}`));
  console.log(chalk.gray(`    Output: ${path.basename(outputPath)}`));

  // Ensure output directory exists
  await fs.ensureDir(path.dirname(outputPath));

  // Run speedscope conversion
  // Note: speedscope doesn't have a direct Firefox → Chrome conversion command
  // We'll need to use a workaround or implement our own converter
  // For now, let's use a simple approach: read Firefox, convert to Chrome format
  
  try {
    await convertFirefoxToChromeManual(inputPath, outputPath);
    console.log(chalk.green(`  ✓ Conversion complete`));
  } catch (error) {
    throw new Error(`Failed to convert profile: ${error instanceof Error ? error.message : error}`);
  }
}

/**
 * Manual conversion from Firefox to Chrome format
 * This is a simplified converter that extracts the essential information
 */
async function convertFirefoxToChromeManual(
  inputPath: string,
  outputPath: string
): Promise<void> {
  // Read Firefox profile
  const firefoxProfile = await fs.readJson(inputPath);

  // Extract the main thread (or first thread)
  const mainThread = firefoxProfile.threads?.[0];
  if (!mainThread) {
    throw new Error('No threads found in Firefox profile');
  }

  // Build Chrome profile structure
  const chromeProfile: any = {
    nodes: [],
    samples: [],
    timeDeltas: [],
    startTime: 0,
    endTime: 0
  };

  // Convert frames to nodes
  const frameTable = mainThread.frameTable;
  const funcTable = mainThread.funcTable;
  const stringTable = mainThread.stringTable;

  if (!frameTable || !funcTable || !stringTable) {
    throw new Error('Invalid Firefox profile structure');
  }

  // Create nodes from frames
  const nodeMap = new Map<number, number>(); // Firefox frame ID → Chrome node ID
  let nodeId = 1;

  for (let i = 0; i < frameTable.length; i++) {
    const funcIndex = frameTable.func?.[i];
    if (funcIndex === undefined) continue;

    const funcNameIndex = funcTable.name?.[funcIndex];
    const fileNameIndex = funcTable.fileName?.[funcIndex];
    const lineNumber = funcTable.lineNumber?.[funcIndex];

    const functionName = funcNameIndex !== undefined ? stringTable[funcNameIndex] : '(unknown)';
    const fileName = fileNameIndex !== undefined ? stringTable[fileNameIndex] : '';

    chromeProfile.nodes.push({
      id: nodeId,
      callFrame: {
        functionName,
        scriptId: '0',
        url: fileName,
        lineNumber: lineNumber || 0,
        columnNumber: 0
      },
      hitCount: 0,
      children: []
    });

    nodeMap.set(i, nodeId);
    nodeId++;
  }

  // Convert samples
  const samples = mainThread.samples;
  if (samples && samples.stack) {
    let previousTime = 0;
    
    for (let i = 0; i < samples.stack.length; i++) {
      const stackIndex = samples.stack[i];
      if (stackIndex === null || stackIndex === undefined) continue;

      // Get the frame at the top of the stack
      const frameIndex = mainThread.stackTable?.frame?.[stackIndex];
      if (frameIndex === undefined) continue;

      const chromeNodeId = nodeMap.get(frameIndex);
      if (chromeNodeId === undefined) continue;

      chromeProfile.samples.push(chromeNodeId);

      // Calculate time delta
      const currentTime = samples.time?.[i] || 0;
      const timeDelta = currentTime - previousTime;
      chromeProfile.timeDeltas.push(timeDelta);
      previousTime = currentTime;
    }

    // Set start and end times
    if (samples.time && samples.time.length > 0) {
      chromeProfile.startTime = samples.time[0];
      chromeProfile.endTime = samples.time[samples.time.length - 1];
    }
  }

  // Write Chrome profile
  await fs.writeJson(outputPath, chromeProfile, { spaces: 2 });
}

/**
 * Checks if a profile file needs conversion
 * 
 * @param profilePath - Path to profile file
 * @param targetFormat - Desired format
 * @returns True if conversion is needed
 */
export async function needsConversion(
  profilePath: string,
  targetFormat: 'chrome' | 'firefox'
): Promise<boolean> {
  const { detectFormat } = await import('./profile-format-detector.js');
  const currentFormat = await detectFormat(profilePath);
  
  return currentFormat !== targetFormat && currentFormat !== 'unknown';
}

/**
 * Gets the output path for a converted profile
 * 
 * @param originalPath - Path to original profile
 * @param targetFormat - Target format
 * @returns Path where converted profile should be saved
 */
export function getConvertedProfilePath(
  originalPath: string,
  targetFormat: 'chrome' | 'firefox'
): string {
  const dir = path.dirname(originalPath);
  const basename = path.basename(originalPath, path.extname(originalPath));
  const extension = targetFormat === 'chrome' ? '.cpuprofile' : '.json';
  
  return path.join(dir, `${basename}_converted${extension}`);
}


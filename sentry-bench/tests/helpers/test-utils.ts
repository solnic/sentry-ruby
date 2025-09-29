import * as fs from 'fs-extra';
import * as path from 'path';
import { spawn } from 'child_process';

/**
 * Test utilities for sentry-bench integration tests
 */

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Run a shell command and capture output
 */
export function runCommand(
  command: string,
  args: string[],
  cwd: string,
  env?: Record<string, string>,
  timeout: number = 30000
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      shell: true
    });
    
    let stdout = '';
    let stderr = '';
    
    const timeoutId = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Command timed out after ${timeout}ms`));
    }, timeout);
    
    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });
    
    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });
    
    child.on('close', (code) => {
      clearTimeout(timeoutId);
      resolve({
        stdout,
        stderr,
        exitCode: code || 0
      });
    });
    
    child.on('error', (error) => {
      clearTimeout(timeoutId);
      reject(error);
    });
  });
}

/**
 * Create a test workspace with basic structure
 */
export async function createTestWorkspace(workspacePath: string): Promise<void> {
  await fs.ensureDir(workspacePath);
  await fs.ensureDir(path.join(workspacePath, 'benchmarks'));
  await fs.ensureDir(path.join(workspacePath, 'results'));
  await fs.ensureDir(path.join(workspacePath, 'sdks'));
  
  // Create a basic package.json
  await fs.writeFile(
    path.join(workspacePath, 'package.json'),
    JSON.stringify({
      name: 'test-workspace',
      version: '1.0.0',
      type: 'module'
    }, null, 2)
  );
}

/**
 * Clean up a test workspace
 */
export async function cleanupTestWorkspace(workspacePath: string): Promise<void> {
  await fs.remove(workspacePath);
}

/**
 * Create a minimal bench config file
 */
export async function createBenchConfig(
  configPath: string,
  options: {
    repository?: string;
    sdkName?: string;
    sdkLanguage?: string;
    setupName?: string;
    benchmarkPath?: string;
    command?: string;
    steps?: Array<{ name: string; run: string; background?: boolean }>;
  }
): Promise<void> {
  const config = {
    repository: options.repository || 'https://github.com/example/test-sdk.git',
    sdk: {
      name: options.sdkName || 'test-sdk',
      language: options.sdkLanguage || 'typescript'
    },
    setup: [
      {
        name: options.setupName || 'Test Benchmark',
        path: options.benchmarkPath || 'benchmarks/test.ts',
        steps: options.steps || [
          {
            name: 'Setup',
            run: 'echo "setup"'
          }
        ],
        command: options.command || 'echo "test"'
      }
    ]
  };
  
  const yaml = require('js-yaml');
  const configContent = yaml.dump(config);
  await fs.writeFile(configPath, configContent);
}

/**
 * Wait for a file to exist
 */
export async function waitForFile(
  filePath: string,
  timeout: number = 5000
): Promise<boolean> {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeout) {
    if (await fs.pathExists(filePath)) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return false;
}

/**
 * Wait for a directory to contain files matching a pattern
 */
export async function waitForFilesInDirectory(
  dirPath: string,
  pattern: RegExp,
  minCount: number = 1,
  timeout: number = 5000
): Promise<boolean> {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeout) {
    if (await fs.pathExists(dirPath)) {
      const files = await fs.readdir(dirPath);
      const matchingFiles = files.filter(f => pattern.test(f));
      
      if (matchingFiles.length >= minCount) {
        return true;
      }
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return false;
}

/**
 * Create a simple TypeScript benchmark file
 */
export async function createSimpleBenchmark(
  filePath: string,
  options: {
    name?: string;
    iterations?: number;
    workload?: string;
  } = {}
): Promise<void> {
  const name = options.name || 'Test Benchmark';
  const iterations = options.iterations || 10;
  const workload = options.workload || 'Math.sqrt(i)';
  
  const content = `#!/usr/bin/env node

/**
 * ${name}
 */

function runBenchmark() {
  console.log('Starting ${name}...');
  
  const iterations = ${iterations};
  let result = 0;
  
  for (let i = 0; i < iterations; i++) {
    result += ${workload};
  }
  
  console.log(\`Completed \${iterations} iterations\`);
  console.log(\`Result: \${result}\`);
  console.log('Benchmark completed successfully');
}

runBenchmark();
`;
  
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content);
}

/**
 * Verify benchmark output contains expected markers
 */
export function verifyBenchmarkOutput(
  output: string,
  expectedMarkers: string[]
): boolean {
  return expectedMarkers.every(marker => output.includes(marker));
}

/**
 * Parse JSON file safely
 */
export async function readJsonFile<T = any>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch (error) {
    return null;
  }
}

/**
 * Count files in directory matching pattern
 */
export async function countFilesInDirectory(
  dirPath: string,
  pattern?: RegExp
): Promise<number> {
  if (!await fs.pathExists(dirPath)) {
    return 0;
  }
  
  const files = await fs.readdir(dirPath);
  
  if (pattern) {
    return files.filter(f => pattern.test(f)).length;
  }
  
  return files.length;
}


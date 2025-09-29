import chalk from 'chalk';
import * as path from 'path';
import fs from 'fs-extra';
import { ConfigParser } from '../../utils/config-parser.js';
import { GitManager } from '../../utils/git.js';
import { BenchConfigOptions, BenchSetup, BenchConfig } from '../../types/bench-config.js';
import { AnalyzeCommand } from './analyze.js';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class BenchCommand {
  private configParser: ConfigParser;
  private gitManager: GitManager;
  private analyzeCommand: AnalyzeCommand;
  private backgroundProcesses: number[] = [];
  private filterPattern?: string; // Store filter pattern for analysis
  private workspace?: string; // Store workspace path for dual-location resolution
  private currentConfig?: BenchConfig; // Store current config for analysis

  constructor() {
    this.configParser = new ConfigParser();
    this.gitManager = new GitManager(); // Will be set per workspace
    this.analyzeCommand = new AnalyzeCommand();

    // Set up signal handlers for cleanup
    process.on('SIGINT', () => this.handleExit('SIGINT'));
    process.on('SIGTERM', () => this.handleExit('SIGTERM'));
    process.on('exit', () => this.handleExit('exit'));
  }

  private async handleExit(signal: string): Promise<void> {
    console.log(chalk.yellow(`\n🛑 Received ${signal}, cleaning up...`));
    await this.cleanupBackgroundProcesses();
    if (signal !== 'exit') {
      process.exit(1);
    }
  }

  async execute(options: BenchConfigOptions): Promise<void> {
    // Use ORIGINAL_CWD if set (from bench.sh wrapper), otherwise use process.cwd()
    const originalCwd = process.env.ORIGINAL_CWD || process.cwd();

    // Set up workspace structure
    const workspace = path.resolve(originalCwd, options.workspace || './');
    this.workspace = workspace; // Store for dual-location resolution
    const sdksDir = path.join(workspace, 'sdks');
    const resultsDir = path.join(workspace, 'results');
    const outputDir = options.outputDir || resultsDir;

    // Resolve config path:
    // 1. If -c/--config is provided, resolve relative to original current directory
    // 2. Otherwise, default to {workspace}/../.bench.yml
    let configPath: string;
    if (options.configPath) {
      configPath = path.isAbsolute(options.configPath)
        ? options.configPath
        : path.resolve(originalCwd, options.configPath);
    } else {
      configPath = path.resolve(workspace, '..', '.bench.yml');
    }

    // Update GitManager with workspace-specific SDK directory
    this.gitManager = new GitManager(sdksDir);

    console.log(chalk.blue('🎯 Bench Command Started'));
    console.log(chalk.gray(`Config: ${configPath}`));
    console.log(chalk.gray(`Workspace: ${workspace}`));
    console.log(chalk.gray(`SDKs: ${sdksDir}`));
    console.log(chalk.gray(`Results: ${outputDir}`));
    console.log('');

    try {
      // Load configuration
      const config = await this.configParser.loadConfig(configPath);
      this.currentConfig = config; // Store for later use in analysis

      // Ensure output directory exists
      await fs.ensureDir(outputDir);
      await fs.ensureDir(sdksDir);

      // Clone repository if specified in config
      let sdkPath: string | undefined;
      if (config.repository) {
        console.log(chalk.blue(`📦 Cloning repository: ${config.repository}`));

        // Extract SDK name from repository URL (e.g., sentry-ruby from https://github.com/getsentry/sentry-ruby.git)
        const repoName = config.repository.split('/').pop()?.replace('.git', '') || 'sdk';
        sdkPath = path.join(sdksDir, repoName);

        // Clone or update the repository
        await this.gitManager.cloneOrUpdateSDK(config.repository);

        console.log(chalk.green(`✓ Repository ready at: ${sdkPath}`));
        console.log('');
      }

      // If versions are specified, run benchmarks for each version
      if (options.versions && options.versions.length > 0) {
        await this.runVersionBenchmarks(config, { ...options, outputDir }, sdkPath);
      } else {
        // Process each setup configuration in current workspace
        for (const [index, setup] of config.setup.entries()) {
          console.log(chalk.blue(`📋 Processing setup ${index + 1}/${config.setup.length}`));
          await this.processSetup(setup, { ...options, outputDir }, sdkPath);
          console.log('');
        }
      }

      console.log(chalk.green('✅ All benchmarks completed successfully!'));

    } catch (error) {
      console.log('');
      throw error;
    } finally {
      // Clean up background processes (this writes the Vernier profiles)
      await this.cleanupBackgroundProcesses();

      // Analyze profiles after cleanup (when profiles have been written)
      const versionsToAnalyze = (this as any).versionsToAnalyze;
      const analyzeOutputDir = (this as any).analyzeOutputDir;

      if (versionsToAnalyze && versionsToAnalyze.length > 0 && this.currentConfig) {
        for (const version of versionsToAnalyze) {
          await this.analyzeProfiles(analyzeOutputDir, version, this.currentConfig);
        }
      }
    }
  }

  private async runVersionBenchmarks(config: BenchConfig, options: BenchConfigOptions, sdkPath?: string): Promise<void> {
    const versions = options.versions!;
    const workspace = options.workspace || './';
    console.log(chalk.blue(`🔄 Running benchmarks for ${versions.length} version(s): ${versions.join(', ')}`));
    console.log(chalk.yellow(`📁 Using workspace: ${workspace}`));
    console.log('');

    const versionsToAnalyze: string[] = [];

    for (const [versionIndex, version] of versions.entries()) {
      console.log(chalk.magenta(`\n🏷️  Version ${versionIndex + 1}/${versions.length}: ${version}`));
      console.log(chalk.gray('─'.repeat(60)));

      try {
        // Clone repository to specific version in separate directory
        if (!config.repository) {
          throw new Error('Repository URL is required in configuration when using --versions');
        }
        const versionSdkPath = await this.gitManager.cloneOrUpdateSDK(config.repository, version);

        // Run benchmarks for this version
        await this.runVersionSpecificBenchmarks(config, options, versionSdkPath, version);

        // Clean up background processes for this version before moving to next
        // This ensures Vernier profiles are written and processes don't accumulate
        await this.cleanupBackgroundProcesses();

        // Track successful versions for later analysis (after cleanup)
        versionsToAnalyze.push(version);

        console.log(chalk.green(`✅ Version ${version} benchmarks completed`));
      } catch (error) {
        console.log(chalk.red(`❌ Version ${version} benchmarks failed: ${error instanceof Error ? error.message : error}`));
        // Clean up any background processes even on failure
        await this.cleanupBackgroundProcesses();
        // Continue with next version instead of failing completely
      }
    }

    // Store versions to analyze for later (after cleanup in finally block)
    (this as any).versionsToAnalyze = versionsToAnalyze;
    (this as any).analyzeOutputDir = options.outputDir || './results';
  }

  private async runVersionSpecificBenchmarks(
    config: BenchConfig,
    options: BenchConfigOptions,
    sdkPath: string,
    version: string
  ): Promise<void> {
    // Create version-specific output directory
    const baseOutputDir = options.outputDir || './tmp/profile';
    const versionOutputDir = path.join(baseOutputDir, `version_${version.replace(/[^a-zA-Z0-9]/g, '_')}`);
    await fs.ensureDir(versionOutputDir);

    // Update options for this version
    const versionOptions = {
      ...options,
      outputDir: versionOutputDir
    };

    // Process each setup configuration for this version
    for (const [index, setup] of config.setup.entries()) {
      console.log(chalk.blue(`📋 Processing setup ${index + 1}/${config.setup.length} for version ${version}`));
      await this.processSetup(setup, versionOptions, sdkPath);
      console.log('');
    }
  }



  private async processSetup(setup: BenchSetup, options: BenchConfigOptions, sdkPath?: string): Promise<void> {
    // Determine which path to use: CLI option (-p) takes precedence over config
    const pathToResolve = options.path || setup.path;

    console.log(chalk.cyan(`🔍 Pattern: ${pathToResolve}`));
    if (options.path) {
      console.log(chalk.gray(`  (overriding config path: ${setup.path})`));
    }

    // Create setup-specific output directory if setup has a name
    let setupOutputDir = options.outputDir || './results';
    if (setup.name) {
      const setupDirName = this.sanitizeDirectoryName(setup.name);
      setupOutputDir = path.join(setupOutputDir, setupDirName);
      await fs.ensureDir(setupOutputDir);
    }

    // Update options with setup-specific output directory
    const setupOptions = {
      ...options,
      outputDir: setupOutputDir
    };

    if (setup.filter) {
      const filterDisplay = Array.isArray(setup.filter) ? setup.filter.join(', ') : setup.filter;
      console.log(chalk.cyan(`🔍 Profile Filter: ${filterDisplay} (will be applied to results)`));
      // Store filter pattern for later use in analysis
      this.filterPattern = Array.isArray(setup.filter) ? setup.filter.join('|') : setup.filter;
    }

    // Resolve path with dual-location support:
    // 1. Check workspace directory first (highest priority)
    // 2. Fall back to SDK repository directory
    let resolvedPaths: string[];

    try {
      if (this.workspace) {
        // Use dual-location resolution when workspace is available
        resolvedPaths = await this.configParser.resolvePathWithDualLocation(
          pathToResolve,
          this.workspace,
          sdkPath
        );
      } else {
        // Fallback to original behavior if workspace is not set
        const basePath = sdkPath || process.cwd();
        resolvedPaths = await this.configParser.resolvePathPattern(pathToResolve, basePath);
      }
    } catch (error) {
      console.log(chalk.red(`❌ ${error instanceof Error ? error.message : error}`));
      return;
    }

    if (resolvedPaths.length === 0) {
      console.log(chalk.yellow(`⚠️  No files found matching pattern: ${pathToResolve}`));
      return;
    }

    console.log(chalk.gray(`Found ${resolvedPaths.length} file(s) matching pattern`));

    // Prepare output directory for environment variable
    const outputDir = setupOptions.outputDir || './results';
    const absoluteOutputDir = path.isAbsolute(outputDir)
      ? outputDir
      : path.resolve(process.cwd(), outputDir);

    // Ensure output directory exists before running setup steps
    // (needed for Vernier to write profiles from background processes)
    await fs.ensureDir(absoluteOutputDir);

    // Check if matrix is defined - if so, expand and run for each matrix combination
    if (setup.matrix && Object.keys(setup.matrix).length > 0) {
      await this.processSetupWithMatrix(setup, resolvedPaths, setupOptions, sdkPath, absoluteOutputDir);
    } else {
      // No matrix - run setup steps normally
      await this.processSetupWithoutMatrix(setup, resolvedPaths, setupOptions, sdkPath, absoluteOutputDir);
    }

    // Apply filter to profile results if specified
    if (setup.filter) {
      const filterPattern = Array.isArray(setup.filter) ? setup.filter.join('|') : setup.filter;
      await this.filterProfileResults(setupOptions.outputDir || './results', filterPattern);
    }
  }

  private async processSetupWithMatrix(
    setup: BenchSetup,
    resolvedPaths: string[],
    setupOptions: BenchConfigOptions,
    sdkPath: string | undefined,
    absoluteOutputDir: string
  ): Promise<void> {
    // For now, we only support single-dimension matrix (e.g., { server: [...] })
    // Multi-dimension matrix would require cartesian product expansion
    const matrixKeys = Object.keys(setup.matrix!);

    if (matrixKeys.length !== 1) {
      throw new Error('Matrix currently only supports a single dimension (e.g., { server: [...] })');
    }

    const matrixKey = matrixKeys[0];
    const matrixValues = setup.matrix![matrixKey];

    console.log(chalk.blue(`🔄 Expanding matrix: ${matrixKey} with ${matrixValues.length} value(s)`));

    // Run setup for each matrix value
    for (const [matrixIndex, matrixValue] of matrixValues.entries()) {
      console.log(chalk.cyan(`\n  📊 Matrix iteration ${matrixIndex + 1}/${matrixValues.length}: ${matrixKey}=${matrixValue.substring(0, 50)}...`));

      // Create matrix variables for interpolation
      const matrixVariables: Record<string, string> = {
        [matrixKey]: matrixValue
      };

      // Also set SENTRY_BENCH_ROOT for scripts to use
      const env: Record<string, string> = {
        ...process.env,
        SENTRY_BENCH_ROOT: this.workspace || process.cwd(),
        VERNIER_OUTPUT_PATH: absoluteOutputDir
      } as Record<string, string>;

      // Run setup steps with matrix variable substitution
      console.log(chalk.blue('  🔧 Running setup steps...'));
      for (const step of setup.steps) {
        // Interpolate matrix variables in the step command
        const interpolatedCommand = this.configParser.interpolateCommand(step.run, matrixVariables);

        await this.runSetupStep(step.name, interpolatedCommand, step.background, sdkPath, absoluteOutputDir, env);

        // Run health checks if this is a background process
        if (step.background && step.healthCheck && step.healthCheck.length > 0) {
          await this.waitForHealthChecks(step.healthCheck, step.name);
        }
      }

      // Run benchmark for each resolved path
      for (const resolvedPath of resolvedPaths) {
        await this.runBenchmark(setup, resolvedPath, setupOptions, sdkPath);
      }

      // Clean up background processes after each matrix iteration
      await this.cleanupBackgroundProcesses();
    }
  }

  private async processSetupWithoutMatrix(
    setup: BenchSetup,
    resolvedPaths: string[],
    setupOptions: BenchConfigOptions,
    sdkPath: string | undefined,
    absoluteOutputDir: string
  ): Promise<void> {
    // Run setup steps
    console.log(chalk.blue('🔧 Running setup steps...'));
    for (const step of setup.steps) {
      await this.runSetupStep(step.name, step.run, step.background, sdkPath, absoluteOutputDir);

      // Run health checks if this is a background process
      if (step.background && step.healthCheck && step.healthCheck.length > 0) {
        await this.waitForHealthChecks(step.healthCheck, step.name);
      }
    }

    // Run benchmark for each resolved path
    for (const resolvedPath of resolvedPaths) {
      await this.runBenchmark(setup, resolvedPath, setupOptions, sdkPath);
    }
  }

  private async runSetupStep(name: string, command: string, background: boolean = false, sdkPath?: string, outputDir?: string, env?: Record<string, string>): Promise<void> {
    console.log(chalk.gray(`  → ${name}`));

    try {
      if (background) {
        const pid = await this.executeBackgroundCommand(command, sdkPath, outputDir, env);
        this.backgroundProcesses.push(pid);
        console.log(chalk.green(`    ✓ ${name} started in background (PID: ${pid})`));
      } else {
        await this.executeCommand(command, sdkPath, env);
        console.log(chalk.green(`    ✓ ${name} completed`));
      }
    } catch (error) {
      console.log(chalk.red(`    ✗ ${name} failed`));
      throw new Error(`Setup step "${name}" failed: ${error instanceof Error ? error.message : error}`);
    }
  }

  private async waitForHealthChecks(urls: string[], stepName: string): Promise<void> {
    console.log(chalk.blue(`  🏥 Running health checks for ${stepName}...`));

    const maxAttempts = 30; // 30 seconds total
    const delayMs = 1000; // 1 second between attempts

    for (const url of urls) {
      console.log(chalk.gray(`    Checking ${url}...`));
      let attempts = 0;
      let healthy = false;
      let lastError: string = '';

      while (attempts < maxAttempts && !healthy) {
        try {
          const response = await fetch(url);
          if (response.ok) {
            healthy = true;
            console.log(chalk.green(`    ✓ ${url} is healthy`));
          } else {
            lastError = `HTTP ${response.status} ${response.statusText}`;
            attempts++;
            if (attempts < maxAttempts) {
              await new Promise(resolve => setTimeout(resolve, delayMs));
            }
          }
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          attempts++;
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, delayMs));
          }
        }
      }

      if (!healthy) {
        console.log(chalk.red(`\n❌ Health check failed for ${url}`));
        console.log(chalk.red(`   Attempts: ${attempts}/${maxAttempts}`));
        console.log(chalk.red(`   Last error: ${lastError}`));
        console.log(chalk.yellow(`\n💡 Check if the background process is running correctly.`));
        console.log(chalk.yellow(`   The process may have crashed or failed to start.`));
        console.log(chalk.yellow(`   Check the output above for any error messages.\n`));
        throw new Error(`Health check failed for ${url} after ${maxAttempts} attempts. Last error: ${lastError}`);
      }
    }

    console.log(chalk.green(`  ✓ All health checks passed for ${stepName}`));
  }

  private async runBenchmark(setup: BenchSetup, filePath: string, options: BenchConfigOptions, sdkPath?: string): Promise<void> {
    const basePath = sdkPath || process.cwd();
    const relativePath = path.relative(basePath, filePath);
    const setupName = setup.name || relativePath;
    console.log(chalk.blue(`🚀 Running benchmark: ${setupName}`));

    // Use the configured output directory (workspace/results)
    const baseOutputDir = options.outputDir || './results';

    // Resolve the absolute path for the output directory
    const absoluteBaseOutputDir = path.isAbsolute(baseOutputDir)
      ? baseOutputDir
      : path.resolve(process.cwd(), baseOutputDir);

    // Handle both single command and commands array
    if (setup.commands && setup.commands.length > 0) {
      // Multiple commands - run each in its own subdirectory
      console.log(chalk.gray(`  Running ${setup.commands.length} command(s) for this setup`));

      for (const [cmdIndex, cmd] of setup.commands.entries()) {
        console.log(chalk.cyan(`\n  📊 Command ${cmdIndex + 1}/${setup.commands.length}: ${cmd.name}`));

        // Create subdirectory for this command's results
        const commandOutputDir = path.join(absoluteBaseOutputDir, this.sanitizeDirectoryName(cmd.name));
        await fs.ensureDir(commandOutputDir);

        await this.executeSingleCommand(
          cmd.run,
          cmd.name,
          relativePath,
          commandOutputDir,
          setup,
          sdkPath
        );
      }
    } else if (setup.command) {
      // Single command - backward compatibility
      await this.executeSingleCommand(
        setup.command,
        setupName,
        relativePath,
        absoluteBaseOutputDir,
        setup,
        sdkPath
      );
    } else {
      throw new Error(`Setup "${setupName}" has neither command nor commands defined`);
    }
  }

  private sanitizeDirectoryName(name: string): string {
    // Convert name to safe directory name
    return name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
  }

  private async executeSingleCommand(
    commandTemplate: string,
    commandName: string,
    relativePath: string,
    absoluteOutputDir: string,
    setup: BenchSetup,
    sdkPath?: string
  ): Promise<void> {
    // Interpolate command with variables
    const variables = {
      path: relativePath,
      file: relativePath,
      output: absoluteOutputDir,
      sdkPath: sdkPath || process.cwd()
    };

    const command = this.configParser.interpolateCommand(commandTemplate, variables);

    // Ensure output directory exists
    await fs.ensureDir(absoluteOutputDir);

    console.log(chalk.gray(`  Command: ${command}`));
    console.log(chalk.gray(`  Output: ${absoluteOutputDir}`));

    const startTime = Date.now();

    // Run the command as specified in the config
    // Set environment variables:
    // - PROFILE_OUTPUT_PATH: where profiling tools should write profiles
    // - SDK_PATH: path to SDK relative to workspace (for bundler/inline)
    const env: Record<string, string> = {
      ...process.env,
      PROFILE_OUTPUT_PATH: absoluteOutputDir
    } as Record<string, string>;

    // Add SDK_PATH if sdkPath is provided (relative to workspace)
    if (sdkPath && this.workspace) {
      env.SDK_PATH = path.relative(this.workspace, sdkPath);
    }

    // Execute the command
    await this.executeCommand(command, sdkPath, env);

    const duration = Date.now() - startTime;
    console.log(chalk.green(`  ✓ Command "${commandName}" completed in ${duration}ms`));
  }

  private async executeCommand(command: string, sdkPath?: string, env?: Record<string, string>): Promise<void> {
    return new Promise((resolve, reject) => {
      // Use workspace as the working directory for all commands
      const cwd = this.workspace || process.cwd();

      // Use bash -c to execute the command properly with shell features
      const child = spawn('bash', ['-c', command], {
        stdio: 'inherit', // Show output in real-time
        cwd: cwd,
        env: env || process.env
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Command failed with exit code ${code}`));
        }
      });

      child.on('error', (error) => {
        reject(error);
      });
    });
  }

  private async executeBackgroundCommand(command: string, sdkPath?: string, outputDir?: string, customEnv?: Record<string, string>): Promise<number> {
    return new Promise((resolve, reject) => {
      // Prepare environment with PROFILE_OUTPUT_PATH and SDK_PATH
      // Set environment variables for the background process
      const sentryBenchRoot = path.resolve(__dirname, '../../..');
      const env: Record<string, string> = customEnv || (outputDir ? {
        ...process.env,
        PROFILE_OUTPUT_PATH: outputDir,
        SENTRY_BENCH_ROOT: sentryBenchRoot
      } : {
        ...process.env,
        SENTRY_BENCH_ROOT: sentryBenchRoot
      } as Record<string, string>);

      // Add SDK_PATH if sdkPath is provided (relative to workspace)
      if (sdkPath && this.workspace) {
        env.SDK_PATH = path.relative(this.workspace, sdkPath);
      }

      if (outputDir) {
        console.log(chalk.gray(`    Setting PROFILE_OUTPUT_PATH=${outputDir}`));
      }

      // Use workspace as the working directory for all commands
      const cwd = this.workspace || process.cwd();

      // For foreman, we need to handle it specially to track all child processes
      if (command.includes('foreman start')) {
        // Start foreman with a new process group so we can kill the entire group
        const child = spawn('bash', ['-c', command], {
          stdio: 'inherit', // Show output in real-time
          cwd: cwd,
          detached: true,
          env: env
        });

        if (!child.pid) {
          reject(new Error('Failed to start foreman process'));
          return;
        }

        // Don't wait for the process to complete
        child.unref();

        child.on('error', (error) => {
          reject(error);
        });

        // Return the PID immediately
        resolve(child.pid);
      } else {
        // For other commands, use the original logic
        const [cmd, ...args] = command.split(' ');

        const child = spawn(cmd, args, {
          stdio: 'inherit', // Show output in real-time
          shell: true,
          cwd: cwd,
          detached: true,
          env: env
        });

        if (!child.pid) {
          reject(new Error('Failed to start background process'));
          return;
        }

        child.unref();

        child.on('error', (error) => {
          reject(error);
        });

        resolve(child.pid);
      }
    });
  }

  private async cleanupBackgroundProcesses(): Promise<void> {
    if (this.backgroundProcesses.length === 0) {
      return;
    }

    console.log(chalk.yellow('🧹 Cleaning up background processes...'));

    for (const pid of this.backgroundProcesses) {
      try {
        // Kill the entire process group (negative PID)
        process.kill(-pid, 'SIGTERM');
        console.log(chalk.gray(`  → Terminated process group ${pid}`));
      } catch (error) {
        try {
          // Fallback to killing just the main process
          process.kill(pid, 'SIGTERM');
          console.log(chalk.gray(`  → Terminated process ${pid}`));
        } catch (fallbackError) {
          console.log(chalk.gray(`  → Process ${pid} already terminated`));
        }
      }
    }

    // Give processes time to clean up and write profiles
    // Vernier needs time to write the profile file on exit
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Force kill any remaining processes
    for (const pid of this.backgroundProcesses) {
      try {
        // Try to kill the process group first
        process.kill(-pid, 'SIGKILL');
      } catch (error) {
        try {
          // Fallback to killing just the main process
          process.kill(pid, 'SIGKILL');
        } catch (fallbackError) {
          // Process is definitely dead now
        }
      }
    }

    // Also kill any remaining foreman processes by name
    try {
      await this.executeCommand('pkill -f foreman || true');
      console.log(chalk.gray(`  → Killed any remaining foreman processes`));
    } catch (error) {
      // Ignore errors
    }

    this.backgroundProcesses = [];
    console.log(chalk.green('✅ Background processes cleaned up'));
  }

  private async analyzeProfiles(outputDir: string, version: string, config: BenchConfig): Promise<void> {
    const versionOutputDir = path.join(outputDir, `version_${version.replace(/[^a-zA-Z0-9]/g, '_')}`);

    try {
      console.log(chalk.blue(`🔍 Analyzing profiles for version ${version}...`));

      // Find all directories that contain profile files (recursively)
      const profileDirs = await this.findProfileDirectories(versionOutputDir);

      if (profileDirs.length > 0) {
        console.log(chalk.gray(`  Found ${profileDirs.length} result directory(ies)`));

        for (const profileDir of profileDirs) {
          const relativePath = path.relative(versionOutputDir, profileDir);
          console.log(chalk.cyan(`  📊 Analyzing: ${relativePath}`));

          await this.analyzeCommand.execute({
            outputDir: profileDir,
            format: 'json',
            pattern: '*.{json,json.gz}',
            filter: this.filterPattern,
            command: relativePath, // Use the relative path as command name
            sdkName: config.sdk?.name || 'Unknown SDK',
            sdkVersion: version
          });
        }
      } else {
        console.log(chalk.yellow(`  ⚠️  No profile directories found`));
      }

      console.log(chalk.green(`  ✓ Profile analysis completed for version ${version}`));
    } catch (error) {
      console.log(chalk.yellow(`  ⚠️  Profile analysis failed for version ${version}: ${error instanceof Error ? error.message : error}`));
    }
  }

  private async findProfileDirectories(baseDir: string): Promise<string[]> {
    const profileDirs: string[] = [];

    async function scanDirectory(dir: string): Promise<void> {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        // Check if this directory contains profile files
        const hasProfiles = entries.some(entry =>
          entry.isFile() && (
            entry.name.endsWith('.json') ||
            entry.name.endsWith('.json.gz')
          )
        );

        if (hasProfiles) {
          profileDirs.push(dir);
        }

        // Recursively scan subdirectories
        for (const entry of entries) {
          if (entry.isDirectory()) {
            await scanDirectory(path.join(dir, entry.name));
          }
        }
      } catch (error) {
        // Ignore errors (e.g., permission denied)
      }
    }

    await scanDirectory(baseDir);
    return profileDirs;
  }

  private async filterProfileResults(outputDir: string, filterPattern: string): Promise<void> {
    try {
      console.log(chalk.blue(`🔍 Filtering profile results with pattern: ${filterPattern}`));
      console.log(chalk.gray(`  Filtering profile content (functions/modules matching: ${filterPattern})`));

      const filterRegex = new RegExp(filterPattern);
      const files = await fs.readdir(outputDir);

      let processedCount = 0;
      let filteredCount = 0;

      for (const file of files) {
        // Only process Firefox profile JSON files
        if (file.startsWith('firefox_') && file.endsWith('.json')) {
          const filePath = path.join(outputDir, file);

          try {
            const profileData = await fs.readJson(filePath);

            // Filter the profile data by keeping only samples that match the filter pattern
            if (profileData.threads && Array.isArray(profileData.threads)) {
              let hasMatchingSamples = false;

              for (const thread of profileData.threads) {
                if (!thread.funcTable || !thread.stringArray) continue;

                // Check if any function names match the filter
                for (let i = 0; i < thread.funcTable.name.length; i++) {
                  const funcName = thread.stringArray[thread.funcTable.name[i]] || '';
                  const fileName = thread.stringArray[thread.funcTable.fileName[i]] || '';

                  if (filterRegex.test(funcName) || filterRegex.test(fileName)) {
                    hasMatchingSamples = true;
                    break;
                  }
                }

                if (hasMatchingSamples) break;
              }

              if (hasMatchingSamples) {
                console.log(chalk.green(`  ✓ Kept: ${file} (contains matching samples)`));
                filteredCount++;
              } else {
                await fs.remove(filePath);
                console.log(chalk.gray(`  ✗ Removed: ${file} (no matching samples)`));
              }
            }

            processedCount++;
          } catch (error) {
            console.log(chalk.yellow(`  ⚠️  Failed to process ${file}: ${error instanceof Error ? error.message : error}`));
          }
        }
      }

      console.log(chalk.green(`  ✓ Filter applied: kept ${filteredCount} of ${processedCount} profile(s)`));
    } catch (error) {
      console.log(chalk.yellow(`  ⚠️  Failed to filter profile results: ${error instanceof Error ? error.message : error}`));
    }
  }

}

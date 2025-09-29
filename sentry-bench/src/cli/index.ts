#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { ServeCommand } from './commands/serve.js';
import { BenchCommand } from './commands/bench.js';

const program = new Command();

program
  .name('sentry-bench')
  .description('Language-agnostic performance profiling and benchmarking tool for Sentry SDKs')
  .version('1.0.0');

program
  .command('serve')
  .description('Start the web dashboard server')
  .option('-p, --port <number>', 'Port to run the server on', '3000')
  .option('--workspace <path>', 'Workspace directory (default: ./)')
  .action(async (options: any) => {
    try {
      const serveCommand = new ServeCommand();
      await serveCommand.execute({
        port: parseInt(options.port),
        workspace: options.workspace || './'
      });
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command('bench')
  .description('Run benchmarks using .bench.yml configuration')
  .option('-c, --config <path>', 'Path to .bench.yml configuration file', '.bench.yml')
  .option('-p, --path <path>', 'Path to benchmark script (overrides config path, checks workspace first, then SDK repo)')
  .option('-o, --output <path>', 'Output directory for results (overrides workspace/results)')
  .option('-i, --iterations <number>', 'Number of iterations to run', '1')
  .option('--versions <versions>', 'Space or comma-separated list of versions to benchmark')
  .option('--workspace <path>', 'Workspace directory (default: ./)')
  .action(async (options: any) => {
    try {
      console.log(chalk.blue('🎯 Starting sentry-bench with configuration...'));

      // Parse versions if provided
      let versions: string[] | undefined;
      if (options.versions) {
        versions = options.versions.includes(',')
          ? options.versions.split(',').map((v: string) => v.trim())
          : options.versions.split(/\s+/).map((v: string) => v.trim()).filter((v: string) => v.length > 0);
      }

      const benchCommand = new BenchCommand();

      // Build options object - only include outputDir if explicitly provided
      const benchOptions: any = {
        configPath: options.config,
        iterations: parseInt(options.iterations),
        versions,
        workspace: options.workspace || './'
      };

      // Only set outputDir if explicitly provided via -o flag
      if (options.output) {
        benchOptions.outputDir = options.output;
      }

      // Only set path if explicitly provided via -p flag
      if (options.path) {
        benchOptions.path = options.path;
      }

      await benchCommand.execute(benchOptions);
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program
  .command('init')
  .description('Initialize sentry-bench workspace')
  .option('-d, --dir <path>', 'Workspace directory', './sentry-bench-workspace')
  .action(async (options: any) => {
    console.log(chalk.blue('📁 Initializing workspace...'));
    console.log(`Creating workspace at: ${options.dir}`);
  });

if (process.argv.length < 3) {
  program.help();
}

program.parse();

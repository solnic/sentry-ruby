import fs from 'fs-extra';
import * as yaml from 'js-yaml';
import * as path from 'path';
import { glob } from 'glob';
import chalk from 'chalk';
import { BenchConfig, BenchSetup } from '../types/bench-config.js';

export class ConfigParser {
  async loadConfig(configPath: string = '.bench.yml'): Promise<BenchConfig> {
    if (!await fs.pathExists(configPath)) {
      throw new Error(`Configuration file not found: ${configPath}`);
    }

    const configContent = await fs.readFile(configPath, 'utf8');

    try {
      const config = yaml.load(configContent) as BenchConfig;
      this.validateConfig(config);
      return config;
    } catch (error) {
      throw new Error(`Failed to parse configuration file: ${error instanceof Error ? error.message : error}`);
    }
  }

  private validateConfig(config: BenchConfig): void {
    if (!config || typeof config !== 'object') {
      throw new Error('Configuration must be an object');
    }

    if (!config.setup || !Array.isArray(config.setup)) {
      throw new Error('Configuration must have a "setup" array');
    }

    // Validate SDK configuration if present
    if (config.sdk) {
      if (typeof config.sdk !== 'object') {
        throw new Error('Configuration "sdk" must be an object');
      }
      if (config.sdk.name && typeof config.sdk.name !== 'string') {
        throw new Error('Configuration "sdk.name" must be a string');
      }
      if (config.sdk.language && typeof config.sdk.language !== 'string') {
        throw new Error('Configuration "sdk.language" must be a string');
      }
    }

    // Validate repository if present
    if (config.repository && typeof config.repository !== 'string') {
      throw new Error('Configuration "repository" must be a string');
    }

    for (const [index, setup] of config.setup.entries()) {
      this.validateSetup(setup, index);
    }
  }

  private validateSetup(setup: BenchSetup, index: number): void {
    if (!setup || typeof setup !== 'object') {
      throw new Error(`Setup item ${index} must be an object`);
    }

    if (!setup.path || typeof setup.path !== 'string') {
      throw new Error(`Setup item ${index} must have a "path" string`);
    }

    // Validate matrix structure if present
    if (setup.matrix) {
      if (typeof setup.matrix !== 'object' || Array.isArray(setup.matrix)) {
        throw new Error(`Setup item ${index} matrix must be an object`);
      }

      for (const [key, values] of Object.entries(setup.matrix)) {
        if (!Array.isArray(values)) {
          throw new Error(`Setup item ${index} matrix.${key} must be an array`);
        }
        if (values.length === 0) {
          throw new Error(`Setup item ${index} matrix.${key} must have at least one value`);
        }
        for (const value of values) {
          if (typeof value !== 'string') {
            throw new Error(`Setup item ${index} matrix.${key} values must be strings`);
          }
        }
      }
    }

    // Validate command structure - must have either 'command' or 'commands'
    const hasCommand = setup.command && typeof setup.command === 'string';
    const hasCommands = setup.commands && Array.isArray(setup.commands);

    if (!hasCommand && !hasCommands) {
      throw new Error(`Setup item ${index} must have either a "command" string or "commands" array`);
    }

    if (hasCommand && hasCommands) {
      throw new Error(`Setup item ${index} cannot have both "command" and "commands" - use one or the other`);
    }

    // Validate commands array structure if present
    if (hasCommands && setup.commands) {
      for (const [cmdIndex, cmd] of setup.commands.entries()) {
        if (!cmd || typeof cmd !== 'object') {
          throw new Error(`Setup item ${index}, command ${cmdIndex} must be an object`);
        }
        if (!cmd.name || typeof cmd.name !== 'string') {
          throw new Error(`Setup item ${index}, command ${cmdIndex} must have a "name" string`);
        }
        if (!cmd.run || typeof cmd.run !== 'string') {
          throw new Error(`Setup item ${index}, command ${cmdIndex} must have a "run" string`);
        }
      }
    }

    if (!setup.steps || !Array.isArray(setup.steps)) {
      throw new Error(`Setup item ${index} must have a "steps" array`);
    }

    for (const [stepIndex, step] of setup.steps.entries()) {
      if (!step || typeof step !== 'object') {
        throw new Error(`Setup item ${index}, step ${stepIndex} must be an object`);
      }

      if (!step.name || typeof step.name !== 'string') {
        throw new Error(`Setup item ${index}, step ${stepIndex} must have a "name" string`);
      }

      if (!step.run || typeof step.run !== 'string') {
        throw new Error(`Setup item ${index}, step ${stepIndex} must have a "run" string`);
      }
    }
  }

  async resolvePathPattern(pattern: string, basePath: string = process.cwd()): Promise<string[]> {
    // Handle glob patterns like spec/features/**/*.spec
    const fullPattern = path.resolve(basePath, pattern);

    try {
      return await glob(fullPattern);
    } catch (error) {
      // If glob fails, treat as literal path
      return [path.resolve(basePath, pattern)];
    }
  }

  /**
   * Resolve a path with dual-location support:
   * 1. Check workspace directory first (highest priority)
   * 2. Fall back to SDK repository directory
   *
   * @param pattern - Path pattern to resolve (can be relative or absolute)
   * @param workspacePath - Workspace directory path
   * @param sdkPath - SDK repository directory path (optional)
   * @returns Array of resolved file paths
   * @throws Error if path is not found in either location
   */
  async resolvePathWithDualLocation(
    pattern: string,
    workspacePath: string,
    sdkPath?: string
  ): Promise<string[]> {
    // If pattern is absolute, use it directly
    if (path.isAbsolute(pattern)) {
      const exists = await fs.pathExists(pattern);
      if (exists) {
        return [pattern];
      }
      throw new Error(`Absolute path not found: ${pattern}`);
    }

    // Try workspace directory first (highest priority)
    const workspaceFullPath = path.resolve(workspacePath, pattern);
    const workspaceExists = await fs.pathExists(workspaceFullPath);

    if (workspaceExists) {
      console.log(chalk.cyan(`📍 Using workspace script: ${workspaceFullPath}`));
      return [workspaceFullPath];
    }

    // Fall back to SDK repository if provided
    if (sdkPath) {
      const sdkFullPath = path.resolve(sdkPath, pattern);
      const sdkExists = await fs.pathExists(sdkFullPath);

      if (sdkExists) {
        console.log(chalk.cyan(`📍 Using SDK repository script: ${sdkFullPath}`));
        return [sdkFullPath];
      }
    }

    // Path not found in either location
    const checkedLocations = [
      `  - Workspace: ${workspaceFullPath}`,
      ...(sdkPath ? [`  - SDK Repository: ${path.resolve(sdkPath, pattern)}`] : [])
    ];

    throw new Error(
      `Script not found in any location:\n${checkedLocations.join('\n')}\n\n` +
      `Please ensure the script exists in one of these locations.`
    );
  }

  interpolateCommand(command: string, variables: Record<string, string>): string {
    let result = command;

    for (const [key, value] of Object.entries(variables)) {
      // Support both {variable} and ${variable} syntax
      // IMPORTANT: Check ${variable} FIRST before {variable} to avoid partial replacements
      // For ${variable}, we need to escape the dollar sign and braces
      const placeholder2Pattern = `\\$\\{${key}\\}`;
      result = result.replace(new RegExp(placeholder2Pattern, 'g'), value);

      // For {variable}, we need to escape the braces
      const placeholder1Pattern = `\\{${key}\\}`;
      result = result.replace(new RegExp(placeholder1Pattern, 'g'), value);
    }

    return result;
  }
}

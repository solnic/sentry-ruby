import * as path from 'path';
import fs from 'fs-extra';
import chalk from 'chalk';
import { ChromeProfileAnalyzer, ProfileAnalysisResult } from '../../core/chrome-profile-analyzer.js';
import { detectFormat } from '../../core/profile-format-detector.js';
import { convertFirefoxToChrome, getConvertedProfilePath } from '../../core/profile-converter.js';
import { glob } from 'glob';
import { gunzipSync } from 'zlib';

export class AnalyzeCommand {
  private chromeAnalyzer: ChromeProfileAnalyzer;
  private filterPattern?: string;
  private benchCommand?: string;

  constructor() {
    this.chromeAnalyzer = new ChromeProfileAnalyzer();
  }

  async execute(options: {
    profilePath?: string;
    outputDir?: string;
    format?: 'json' | 'summary' | 'detailed';
    pattern?: string;
    filter?: string | string[];
    sdkName?: string;
    sdkVersion?: string;
    command?: string;
  }): Promise<void> {
    console.log(chalk.blue('🔍 Starting profile analysis...'));

    // Store filter pattern for use in result filtering
    // Convert array to regex pattern if needed
    if (options.filter) {
      this.filterPattern = Array.isArray(options.filter)
        ? options.filter.join('|')
        : options.filter;
      console.log(chalk.blue(`🔍 Applying filter: ${this.filterPattern}`));
    }

    // Store command for use in output
    this.benchCommand = options.command;

    const profilePaths = await this.findProfileFiles(options);

    if (profilePaths.length === 0) {
      console.log(chalk.yellow('No profile files found.'));
      console.log(chalk.gray('Expected files matching: *.json or *.cpuprofile'));
      return;
    }

    console.log(chalk.gray(`Found ${profilePaths.length} profile file(s) to analyze`));

    const results: Array<{ path: string; analysis?: ProfileAnalysisResult; error?: string; format?: string }> = [];

    for (const profilePath of profilePaths) {
      console.log(chalk.gray(`  Analyzing: ${path.basename(profilePath)}`));

      try {
        // Detect format
        const format = await detectFormat(profilePath);
        console.log(chalk.gray(`    Format: ${format}`));

        let actualProfilePath = profilePath;

        // Convert Firefox → Chrome if needed
        if (format === 'firefox') {
          const convertedPath = getConvertedProfilePath(profilePath, 'chrome');
          if (!await fs.pathExists(convertedPath)) {
            console.log(chalk.gray(`    Converting Firefox → Chrome...`));
            await convertFirefoxToChrome(profilePath, convertedPath);
          }
          actualProfilePath = convertedPath;
        } else if (format !== 'chrome') {
          throw new Error(`Unknown profile format: ${format}`);
        }

        // Always analyze as Chrome profile (either native or converted)
        const analysis = await this.chromeAnalyzer.analyzeProfile(actualProfilePath);

        results.push({ path: profilePath, analysis, format });

        console.log(chalk.green(`    ✓ ${analysis.executionMetrics.sampleCount} samples`));
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        results.push({ path: profilePath, error: errorMessage });
        console.log(chalk.red(`    ✗ Failed: ${errorMessage}`));

        // Show full stack trace for debugging
        if (error instanceof Error && error.stack) {
          console.log(chalk.gray(`       Stack trace:`));
          error.stack.split('\n').slice(1, 6).forEach(line => {
            console.log(chalk.gray(`       ${line.trim()}`));
          });
        }
      }
    }

    // Generate output
    await this.generateOutput(results, options);

    console.log(chalk.green('✅ Analysis completed!'));
  }

  private async findProfileFiles(options: {
    profilePath?: string;
    pattern?: string;
    outputDir?: string;
  }): Promise<string[]> {
    if (options.profilePath) {
      // Single file specified
      if (await fs.pathExists(options.profilePath)) {
        return [options.profilePath];
      } else {
        throw new Error(`Profile file not found: ${options.profilePath}`);
      }
    }

    // Search for profile files - support both plain JSON and gzipped profiles
    const searchDir = options.outputDir || './tmp/profile';
    const pattern = options.pattern || '*.{json,json.gz}';
    const searchPattern = path.join(searchDir, pattern);

    try {
      const files = await glob(searchPattern);

      // Filter out non-Firefox profile files (like gc_stats_*.json, firefox_analysis_*.json)
      const profileFiles = files.filter(file => {
        const basename = path.basename(file);
        // Exclude GC stats files and analysis result files
        if (basename.startsWith('gc_stats_') || basename.startsWith('firefox_analysis_')) {
          return false;
        }
        return true;
      });

      // Decompress any .gz files
      const decompressedFiles = await this.decompressGzipFiles(profileFiles, searchDir);
      return decompressedFiles.sort();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.log(chalk.yellow(`Warning: Could not search for profiles in ${searchDir}: ${errorMessage}`));
      return [];
    }
  }

  private async decompressGzipFiles(files: string[], outputDir: string): Promise<string[]> {
    const decompressedFiles: string[] = [];

    for (const file of files) {
      if (file.endsWith('.gz')) {
        try {
          console.log(chalk.gray(`  Decompressing: ${path.basename(file)}`));
          const gzipData = await fs.readFile(file);
          const decompressed = gunzipSync(gzipData);

          // Write decompressed file next to the original
          const decompressedPath = file.replace(/\.gz$/, '');
          await fs.writeFile(decompressedPath, decompressed);

          decompressedFiles.push(decompressedPath);
          console.log(chalk.green(`    ✓ Decompressed to: ${path.basename(decompressedPath)}`));
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.log(chalk.red(`    ✗ Failed to decompress ${path.basename(file)}: ${errorMessage}`));
        }
      } else {
        decompressedFiles.push(file);
      }
    }

    return decompressedFiles;
  }

  private async generateOutput(
    results: Array<{ path: string; analysis?: ProfileAnalysisResult; error?: string }>,
    options: { format?: string; outputDir?: string; sdkName?: string; sdkVersion?: string }
  ): Promise<void> {
    const format = options.format || 'summary';
    const outputDir = options.outputDir || './tmp/profile';

    switch (format) {
      case 'json':
        await this.generateJsonOutput(results, outputDir, options.sdkName, options.sdkVersion);
        break;
      case 'detailed':
        await this.generateDetailedOutput(results, outputDir);
        break;
      case 'summary':
      default:
        this.generateSummaryOutput(results);
        break;
    }
  }

  private async generateJsonOutput(
    results: Array<{ path: string; analysis?: ProfileAnalysisResult; error?: string }>,
    outputDir: string,
    sdkName?: string,
    sdkVersion?: string
  ): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputPath = path.join(outputDir, `firefox_analysis_${timestamp}.json`);

    // Calculate aggregated metrics
    const successful = results.filter(r => r.analysis);
    const aggregatedMetrics = this.calculateAggregatedMetrics(successful);
    const topFunctions = this.calculateTopFunctions(successful);

    const output = {
      meta: {
        sdk: {
          name: sdkName || 'Unknown SDK',
          version: sdkVersion || 'unknown'
        },
        command: this.benchCommand // Include the command used for benchmarking
      },
      timestamp: new Date().toISOString(),
      profilesAnalyzed: results.length,
      successfulAnalyses: successful.length,
      failedAnalyses: results.filter(r => r.error).length,
      filter: this.filterPattern, // Include filter pattern in output
      aggregatedMetrics,
      topFunctions,
      results: results.map(result => ({
        profileFile: path.basename(result.path),
        profilePath: result.path,
        firefox_profile: result.path, // Full path for line-level analysis
        analysis: result.analysis,
        error: result.error,
        analysisError: result.error // Add for compatibility
      }))
    };

    await fs.ensureDir(outputDir);
    await fs.writeJson(outputPath, output, { spaces: 2 });

    console.log(chalk.blue(`📄 JSON report saved to: ${outputPath}`));
  }

  private calculateAggregatedMetrics(
    successful: Array<{ path: string; analysis?: ProfileAnalysisResult }>
  ): any {
    if (successful.length === 0) {
      return {
        totalSamples: 0,
        totalDurationMs: 0,
        averageDurationMs: 0
      };
    }

    const totalSamples = successful.reduce((sum, r) => sum + r.analysis!.executionMetrics.sampleCount, 0);
    const totalDuration = successful.reduce((sum, r) => sum + r.analysis!.executionMetrics.totalDurationMs, 0);

    return {
      totalSamples,
      totalDurationMs: totalDuration,
      averageDurationMs: totalDuration / successful.length
    };
  }

  private calculateTopFunctions(
    successful: Array<{ path: string; analysis?: ProfileAnalysisResult }>
  ): Array<{ name: string; sampleCount: number; percentage: number; category: string; fileName: string }> {
    if (successful.length === 0) {
      return [];
    }

    const totalSamples = successful.reduce((sum, r) => sum + r.analysis!.executionMetrics.sampleCount, 0);
    const allFunctions = new Map<string, { count: number; category: string; fileName: string }>();

    // Apply filter if specified
    const filterRegex = this.filterPattern ? new RegExp(this.filterPattern) : null;

    successful.forEach(result => {
      result.analysis!.performanceHotspots.topFunctions.forEach(func => {
        // Skip functions that don't match the filter
        if (filterRegex) {
          const matchesName = filterRegex.test(func.name);
          const matchesFile = filterRegex.test(func.fileName);
          if (!matchesName && !matchesFile) {
            return; // Skip this function
          }
        }

        const existing = allFunctions.get(func.name) || { count: 0, category: func.category, fileName: func.fileName };
        existing.count += func.sampleCount;
        allFunctions.set(func.name, existing);
      });
    });

    const filteredFunctions = Array.from(allFunctions.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 20)
      .map(([name, data]) => ({
        name,
        sampleCount: data.count,
        percentage: totalSamples > 0 ? (data.count / totalSamples) * 100 : 0,
        category: data.category,
        fileName: data.fileName
      }));

    if (filterRegex && filteredFunctions.length > 0) {
      console.log(chalk.blue(`  ℹ️  Filter applied: showing ${filteredFunctions.length} functions matching "${this.filterPattern}"`));
    }

    return filteredFunctions;
  }

  private async generateDetailedOutput(
    results: Array<{ path: string; analysis?: ProfileAnalysisResult; error?: string }>,
    outputDir: string
  ): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputPath = path.join(outputDir, `firefox_analysis_detailed_${timestamp}.txt`);

    let output = `Firefox Profile Analysis Report\n`;
    output += `Generated: ${new Date().toISOString()}\n`;
    output += `Profiles Analyzed: ${results.length}\n`;
    output += `${'='.repeat(60)}\n\n`;

    for (const result of results) {
      output += `Profile: ${path.basename(result.path)}\n`;
      output += `Path: ${result.path}\n`;

      if (result.error) {
        output += `Status: FAILED\n`;
        output += `Error: ${result.error}\n\n`;
        continue;
      }

      if (!result.analysis) {
        output += `Status: NO ANALYSIS\n\n`;
        continue;
      }

      const analysis = result.analysis;
      output += `Status: SUCCESS\n`;
      output += `\nExecution Metrics:\n`;
      output += `  Total Duration: ${analysis.executionMetrics.totalDurationMs.toFixed(2)}ms\n`;
      output += `  Sample Count: ${analysis.executionMetrics.sampleCount}\n`;
      output += `  Sampling Interval: ${analysis.executionMetrics.samplingIntervalMs.toFixed(2)}ms\n`;
      output += `  Threads Analyzed: ${analysis.executionMetrics.threadsAnalyzed}\n`;

      output += `\nTop Functions:\n`;
      analysis.performanceHotspots.topFunctions.slice(0, 10).forEach((func, index) => {
        output += `  ${index + 1}. ${func.name} (${func.sampleCount} samples, ${func.percentage.toFixed(2)}%)\n`;
        output += `      File: ${func.fileName}\n`;
        output += `      Category: ${func.category}\n`;
      });

      output += `\n${'='.repeat(60)}\n\n`;
    }

    await fs.ensureDir(outputDir);
    await fs.writeFile(outputPath, output);

    console.log(chalk.blue(`📄 Detailed report saved to: ${outputPath}`));
  }

  private generateSummaryOutput(
    results: Array<{ path: string; analysis?: ProfileAnalysisResult; error?: string }>
  ): void {
    const successful = results.filter(r => r.analysis);
    const failed = results.filter(r => r.error);

    console.log(chalk.blue('\n📊 Analysis Summary'));
    console.log(chalk.gray('─'.repeat(50)));

    console.log(`Total profiles: ${results.length}`);
    console.log(`Successful: ${chalk.green(successful.length)}`);
    console.log(`Failed: ${chalk.red(failed.length)}`);

    if (successful.length > 0) {
      const totalSamples = successful.reduce((sum, r) => sum + r.analysis!.executionMetrics.sampleCount, 0);
      const totalDuration = successful.reduce((sum, r) => sum + r.analysis!.executionMetrics.totalDurationMs, 0);

      console.log(chalk.blue('\n🔍 Aggregated Metrics'));
      console.log(chalk.gray('─'.repeat(50)));
      console.log(`Total samples: ${totalSamples.toLocaleString()}`);
      console.log(`Total duration: ${totalDuration.toFixed(2)}ms`);
      console.log(`Average duration: ${(totalDuration / successful.length).toFixed(2)}ms`);

      // Show top functions across all profiles
      const allFunctions = new Map<string, { count: number; category: string }>();
      successful.forEach(result => {
        result.analysis!.performanceHotspots.topFunctions.forEach(func => {
          const existing = allFunctions.get(func.name) || { count: 0, category: func.category };
          existing.count += func.sampleCount;
          allFunctions.set(func.name, existing);
        });
      });

      const topFunctions = Array.from(allFunctions.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 10);

      if (topFunctions.length > 0) {
        console.log(chalk.blue('\n🔥 Top Functions (Across All Profiles)'));
        console.log(chalk.gray('─'.repeat(50)));
        topFunctions.forEach(([name, data], index) => {
          const percentage = totalSamples > 0 ? (data.count / totalSamples) * 100 : 0;
          console.log(`${index + 1}. ${name}`);
          console.log(`   ${data.count.toLocaleString()} samples (${percentage.toFixed(2)}%) - ${data.category}`);
        });
      }
    }

    if (failed.length > 0) {
      console.log(chalk.red('\n❌ Failed Analyses'));
      console.log(chalk.gray('─'.repeat(50)));
      failed.forEach(result => {
        console.log(`${path.basename(result.path)}: ${result.error}`);
      });
    }

    console.log(chalk.gray('\n💡 Tip: Use --format=detailed for comprehensive analysis or --format=json for machine-readable output'));
  }
}

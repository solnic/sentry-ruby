import { spawn, SpawnOptions } from 'child_process';
import * as os from 'os';
import * as path from 'path';
import fs from 'fs-extra';
import { SystemMetrics, GCStats } from '../types/index.js';

export class SystemProfiler {
  private platform: string;

  constructor() {
    this.platform = os.platform();
  }

  async profileCommand(
    command: string,
    args: string[],
    options: SpawnOptions = {},
    enableMemoryProfiling: boolean = false
  ): Promise<SystemMetrics> {
    const startTime = process.hrtime.bigint();
    let maxMemoryMb = 0;
    const memorySamples: Array<{ timestampMs: number; memoryMb: number }> = [];

    return new Promise((resolve, reject) => {
      let stderr = '';
      let stdout = '';

      const child = spawn(command, args, {
        ...options,
        stdio: ['inherit', 'pipe', 'pipe']
      });

      const pid = child.pid;

      // Monitor memory usage periodically if enabled
      let memoryInterval: NodeJS.Timeout | null = null;
      if (enableMemoryProfiling && pid) {
        memoryInterval = setInterval(async () => {
          try {
            const memMb = await this.getProcessMemory(pid);
            if (memMb > 0) {
              maxMemoryMb = Math.max(maxMemoryMb, memMb);
              const timestampMs = Number(process.hrtime.bigint() - startTime) / 1_000_000;
              memorySamples.push({ timestampMs, memoryMb: memMb });
            }
          } catch (error) {
            // Ignore memory monitoring errors (process may have exited)
          }
        }, 100); // Sample every 100ms
      }

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (memoryInterval) {
          clearInterval(memoryInterval);
        }
        const endTime = process.hrtime.bigint();
        const executionTimeMs = Number(endTime - startTime) / 1_000_000;

        if (code !== 0) {
          const errorMsg = stderr || stdout || `No error output, exit code: ${code}`;
          reject(new Error(`Command failed with code ${code}: ${errorMsg}`));
          return;
        }

        const metrics: SystemMetrics = {
          executionTimeMs,
          memoryUsageMb: maxMemoryMb || 0,
          cpuUserPercent: 0,
          cpuSystemPercent: 0
        };

        // Add memory profiling data if enabled
        if (enableMemoryProfiling && memorySamples.length > 0) {
          const avgMemory = memorySamples.reduce((sum, s) => sum + s.memoryMb, 0) / memorySamples.length;
          metrics.memoryMetrics = {
            peakMb: maxMemoryMb,
            averageMb: avgMemory,
            samples: memorySamples
          };
        }

        resolve(metrics);
      });

      child.on('error', (error) => {
        if (memoryInterval) {
          clearInterval(memoryInterval);
        }
        reject(error);
      });
    });
  }

  /**
   * Get memory usage of a process by PID using OS-level tools
   */
  private async getProcessMemory(pid: number): Promise<number> {
    try {
      if (this.platform === 'linux') {
        // Read from /proc/[pid]/status
        const statusPath = `/proc/${pid}/status`;
        const status = await fs.readFile(statusPath, 'utf8');
        const vmRssMatch = status.match(/VmRSS:\s+(\d+)\s+kB/);
        if (vmRssMatch) {
          return parseInt(vmRssMatch[1]) / 1024; // Convert KB to MB
        }
      } else if (this.platform === 'darwin') {
        // Use ps command on macOS
        const { execSync } = require('child_process');
        const output = execSync(`ps -o rss= -p ${pid}`, { encoding: 'utf8' });
        const rssKb = parseInt(output.trim());
        if (!isNaN(rssKb)) {
          return rssKb / 1024; // Convert KB to MB
        }
      }
    } catch (error) {
      // Process may have exited or we don't have permission
    }
    return 0;
  }

  async profileCommandWithGCStats(
    command: string,
    args: string[],
    options: SpawnOptions = {}
  ): Promise<SystemMetrics> {
    // Create temp file for GC stats output
    const gcStatsPath = path.join(
      options.cwd as string || process.cwd(),
      `gc_stats_${Date.now()}.json`
    );

    // Path to GC stats wrapper script
    const wrapperPath = path.join(__dirname, '../../scripts/gc_stats_wrapper.rb');

    // Build command to run through GC stats wrapper
    const wrapperArgs = [
      wrapperPath,
      '--output',
      gcStatsPath,
      '--',
      command,
      ...args
    ];

    try {
      // Run command through wrapper
      const metrics = await this.profileCommand('ruby', wrapperArgs, options);

      // Read GC stats from output file
      if (await fs.pathExists(gcStatsPath)) {
        const gcStatsData = await fs.readJson(gcStatsPath);

        // Add GC stats to metrics
        metrics.gcStats = {
          gcCount: gcStatsData.gc_stats.delta.gc_count,
          allocatedObjects: gcStatsData.gc_stats.delta.allocated_objects,
          heapLiveSlots: gcStatsData.gc_stats.final.heap_live_slots,
          heapAllocatedPages: gcStatsData.gc_stats.final.heap_allocated_pages
        };

        // Clean up temp file
        await fs.remove(gcStatsPath);
      }

      return metrics;
    } catch (error) {
      // Clean up temp file on error
      if (await fs.pathExists(gcStatsPath)) {
        await fs.remove(gcStatsPath);
      }
      throw error;
    }
  }

  private getTimeCommand(): string {
    switch (this.platform) {
      case 'darwin':
        // On macOS, use built-in time or try to find gtime
        try {
          require('child_process').execSync('which gtime', { stdio: 'ignore' });
          return 'gtime';
        } catch {
          return '/usr/bin/time';
        }
      case 'linux':
        return '/usr/bin/time';
      default:
        return 'time';
    }
  }

  private getTimeArgs(): string[] {
    switch (this.platform) {
      case 'darwin':
        // macOS time has different flags
        try {
          require('child_process').execSync('which gtime', { stdio: 'ignore' });
          return ['-v']; // GNU time verbose
        } catch {
          return ['-l']; // BSD time verbose
        }
      case 'linux':
        return ['-v']; // Verbose output
      default:
        return [];
    }
  }

  private parseTimeOutput(timeOutput: string, fallbackTimeMs: number): SystemMetrics {
    const lines = timeOutput.split('\n');
    let executionTimeMs = fallbackTimeMs;
    let memoryUsageMb = 0;
    let cpuUserPercent = 0;
    let cpuSystemPercent = 0;

    for (const line of lines) {
      // GNU time format parsing
      const gnuTimeMatch = line.match(/Elapsed.*time.*:\s*(\d+):(\d+\.\d+)/);
      if (gnuTimeMatch) {
        const minutes = parseInt(gnuTimeMatch[1]);
        const seconds = parseFloat(gnuTimeMatch[2]);
        executionTimeMs = (minutes * 60 + seconds) * 1000;
      }

      // BSD time format parsing (macOS)
      const bsdRealMatch = line.match(/^\s*([\d.]+)\s+real/);
      if (bsdRealMatch) {
        executionTimeMs = parseFloat(bsdRealMatch[1]) * 1000;
      }

      // Memory usage - GNU format
      const gnuMemoryMatch = line.match(/Maximum resident set size.*:\s*(\d+)/);
      if (gnuMemoryMatch) {
        memoryUsageMb = parseInt(gnuMemoryMatch[1]) / 1024; // Convert KB to MB
      }

      // Memory usage - BSD format (bytes on macOS)
      const bsdMemoryMatch = line.match(/(\d+)\s+maximum resident set size/);
      if (bsdMemoryMatch) {
        memoryUsageMb = parseInt(bsdMemoryMatch[1]) / (1024 * 1024); // Convert bytes to MB
      }

      // CPU usage - GNU format
      const gnuCpuMatch = line.match(/Percent of CPU.*:\s*(\d+)%/);
      if (gnuCpuMatch) {
        const totalCpu = parseInt(gnuCpuMatch[1]);
        cpuUserPercent = totalCpu * 0.8;
        cpuSystemPercent = totalCpu * 0.2;
      }

      // CPU usage - BSD format
      const bsdUserMatch = line.match(/^\s*([\d.]+)\s+user/);
      const bsdSysMatch = line.match(/^\s*([\d.]+)\s+sys/);
      if (bsdUserMatch) {
        const userTime = parseFloat(bsdUserMatch[1]);
        cpuUserPercent = executionTimeMs > 0 ? (userTime * 1000 / executionTimeMs) * 100 : 0;
      }
      if (bsdSysMatch) {
        const sysTime = parseFloat(bsdSysMatch[1]);
        cpuSystemPercent = executionTimeMs > 0 ? (sysTime * 1000 / executionTimeMs) * 100 : 0;
      }
    }

    return {
      executionTimeMs,
      memoryUsageMb,
      cpuUserPercent,
      cpuSystemPercent
    };
  }
}

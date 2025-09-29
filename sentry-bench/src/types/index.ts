export interface BenchmarkMetrics {
  executionTime: {
    totalMs: number;
    averageMs: number;
    minMs: number;
    maxMs: number;
    stdDev: number;
  };
  memoryUsage: {
    peakMb: number;
    averageMb: number;
    allocations: number;
    gcCollections: number;
  };
  cpuUsage: {
    userPercent: number;
    systemPercent: number;
    cycles?: number;
    instructions?: number;
  };
}

export interface BenchmarkReport {
  meta: {
    timestamp: string;
    sdk: {
      name: string;
      version: string;
      language: string;
    };
    test: {
      name: string;
      path: string;
      iterations: number;
    };
    environment: {
      os: string;
      arch: string;
      runtime: string;
    };
  };
  metrics: BenchmarkMetrics;
  profilingData?: {
    cpuProfilePath?: string;        // Path to .cpuprofile file
    originalProfilePath?: string;   // Path to original profile if converted from Firefox
    memoryMetrics?: MemoryMetrics;  // Memory profiling results
  };
}

export interface MemoryMetrics {
  peakMb: number;
  averageMb: number;
  samples: Array<{ timestampMs: number; memoryMb: number }>;
}

export interface GCStats {
  gcCount: number;
  allocatedObjects: number;
  heapLiveSlots: number;
  heapAllocatedPages: number;
}

export interface SystemMetrics {
  executionTimeMs: number;
  memoryUsageMb: number;
  cpuUserPercent: number;
  cpuSystemPercent: number;
  gcStats?: GCStats;
  memoryMetrics?: MemoryMetrics;
}

// Sentry Profile Structure (based on envelope format)
// This is the standard format used by Sentry internally
export interface SentryProfileFrame {
  function: string;
  module?: string;
  filename?: string;
  abs_path?: string;
  lineno?: number;
  in_app?: boolean;
}

export interface SentryProfileSample {
  stack_id: number;
  thread_id: string;
  elapsed_since_start_ns: string;
}

export interface SentryProfileThreadMetadata {
  [threadId: string]: {
    name?: string;
  };
}

export interface SentryProfile {
  frames: SentryProfileFrame[];
  stacks: number[][]; // Array of frame indices
  samples: SentryProfileSample[];
  thread_metadata?: SentryProfileThreadMetadata;
}

export interface SentryProfileEnvelope {
  event_id: string;
  version: string;
  platform: string;
  profile: SentryProfile;
  timestamp?: string;
  release?: string;
  environment?: string;
  transaction?: {
    id: string;
    name: string;
    trace_id?: string;
    active_thread_id?: string;
  };
  device?: {
    architecture?: string;
  };
  os?: {
    name?: string;
    version?: string;
  };
  runtime?: {
    name?: string;
    version?: string;
  };
}

// Re-export bench config types
export * from './bench-config';

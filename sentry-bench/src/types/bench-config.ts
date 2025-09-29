export interface BenchStep {
  name: string;
  run: string;
  background?: boolean;
  healthCheck?: string[]; // URLs to check for health after starting background process
  profile_memory?: boolean; // Enable system-level memory profiling for this step
}

export interface BenchCommand {
  name: string;
  run: string;
  profile_memory?: boolean; // Enable system-level memory profiling for this command
}

export interface BenchSetup {
  name?: string; // Optional name for the setup
  path: string;
  matrix?: Record<string, string[]>; // Matrix variables for expanding steps (e.g., { server: [...] })
  steps: BenchStep[];
  // Support both single command (backward compatibility) and commands array (grouped scenarios)
  command?: string;
  commands?: BenchCommand[];
  filter?: string | string[]; // Optional regex pattern(s) to filter profiling results (applied to function/file names in samples)
  profile_memory?: boolean; // Enable system-level memory profiling for the command
}

export interface BenchConfig {
  setup: BenchSetup[];
  repository?: string;
  workspace?: string;
  sdk?: {
    name?: string;
    language?: string;
  };
}

export interface BenchConfigOptions {
  configPath?: string;
  path?: string; // Override path from config - checks workspace first, then SDK repo
  outputDir?: string;
  iterations?: number;
  versions?: string[];
  workspace?: string;
}

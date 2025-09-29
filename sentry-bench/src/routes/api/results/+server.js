import { json } from '@sveltejs/kit';
import fs from 'fs';
import path from 'path';

// Support WORKSPACE environment variable for flexible workspace location
const WORKSPACE = process.env.WORKSPACE || process.cwd();
const RESULTS_DIR = path.join(WORKSPACE, 'results');

// Extract setup and command names from directory path
function extractPathMetadata(itemPath, resultsDir) {
  const relativePath = path.relative(resultsDir, itemPath);
  const parts = relativePath.split(path.sep);

  // Expected structure: version_X_Y_Z/setup_name/command_name/file.json
  // or: version_X_Y_Z/file.json (backward compatibility)

  let version = null;
  let setupName = null;
  let commandName = null;

  if (parts.length >= 1) {
    const versionMatch = parts[0].match(/^version_(.+)$/);
    if (versionMatch) {
      version = versionMatch[1].replace(/_/g, '.');
    }
  }

  if (parts.length >= 2) {
    setupName = parts[1].replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  if (parts.length >= 3) {
    commandName = parts[2].replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  return { version, setupName, commandName };
}

// Recursively find all JSON files in a directory
async function findJsonFiles(dir, version = null, setupName = null, commandName = null) {
  const results = [];
  const gcStatsMap = new Map(); // Store GC stats by directory

  if (!fs.existsSync(dir)) {
    return results;
  }

  const items = fs.readdirSync(dir);

  // First pass: collect GC stats files
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = fs.statSync(itemPath);

    if (!stats.isDirectory() && item.startsWith('gc_stats_') && item.endsWith('.json')) {
      try {
        const content = fs.readFileSync(itemPath, 'utf8');
        const gcData = JSON.parse(content);
        gcStatsMap.set(dir, gcData);
      } catch (error) {
        console.warn(`Warning: Could not read GC stats ${item}:`, error.message);
      }
    }
  }

  // Second pass: process directories and Firefox analysis files
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = fs.statSync(itemPath);

    if (stats.isDirectory()) {
      // Extract metadata from path
      const metadata = extractPathMetadata(itemPath, RESULTS_DIR);

      // Recursively scan subdirectories
      const subResults = await findJsonFiles(
        itemPath,
        metadata.version || version,
        metadata.setupName || setupName,
        metadata.commandName || commandName
      );
      results.push(...subResults);
    } else if (item.endsWith('.json')) {
      // Process Firefox analysis JSON files
      if (item.startsWith('firefox_analysis_')) {
        try {
          const content = fs.readFileSync(itemPath, 'utf8');
          const result = JSON.parse(content);

          // Add metadata about the file
          result._file = item;
          result._version = version || 'unknown';
          result._setupName = setupName || 'Unknown Setup';
          result._commandName = commandName || result.meta?.command || 'Unknown Command';
          result._path = itemPath;
          result._sdkName = result.meta?.sdk?.name || 'Unknown SDK';

          // Create a unique ID for this result
          result._id = `${result._version}/${setupName || 'default'}/${commandName || 'default'}/${item}`;

          // Attach GC stats if available for this directory
          if (gcStatsMap.has(dir)) {
            result.gcStats = gcStatsMap.get(dir);
          }

          results.push(result);
        } catch (error) {
          console.warn(`Warning: Could not read ${item}:`, error.message);
        }
      }
      // Skip individual Firefox profile JSONs (firefox_*.json but not firefox_analysis_*)
      // and skip individual GC stats files (they're already attached to Firefox analysis results)
    }
  }

  // Third pass: Create synthetic results for directories that only have GC stats (no Firefox analysis)
  // This handles the case where a command only does GC profiling without Vernier
  if (gcStatsMap.has(dir)) {
    // Check if we already created a result for this directory (via Firefox analysis)
    const hasFirefoxResult = results.some(r => r._path && path.dirname(r._path) === dir);

    if (!hasFirefoxResult) {
      // Create a synthetic result for GC stats only
      const gcData = gcStatsMap.get(dir);
      const result = {
        meta: {
          sdk: {
            name: 'Ruby SDK',
            version: version || 'unknown'
          },
          command: commandName || 'Unknown Command'
        },
        timestamp: new Date().toISOString(),
        profilesAnalyzed: 0,
        successfulAnalyses: 0,
        failedAnalyses: 0,
        aggregatedMetrics: {
          totalSamples: 0,
          totalDurationMs: null,
          averageDurationMs: null,
          gcMetrics: null,
          threadMetrics: null
        },
        topFunctions: [],
        results: [],
        gcStats: gcData,
        _file: `gc_stats_${commandName || 'unknown'}.json`,
        _version: version || 'unknown',
        _setupName: setupName || 'Unknown Setup',
        _commandName: commandName || 'Unknown Command',
        _path: dir,
        _sdkName: 'Ruby SDK',
        _id: `${version || 'unknown'}/${setupName || 'default'}/${commandName || 'default'}/gc_stats`,
        _isGCStatsOnly: true
      };

      results.push(result);
    }
  }

  return results;
}

export async function GET() {
  try {
    console.log(`[API] Looking for results in: ${RESULTS_DIR}`);
    console.log(`[API] Workspace: ${WORKSPACE}`);

    const results = await findJsonFiles(RESULTS_DIR);

    // Sort by filename (which contains timestamp), newest first
    results.sort((a, b) => b._file.localeCompare(a._file));

    console.log(`[API] Found ${results.length} result file(s)`);

    return json(results);
  } catch (error) {
    console.error('Error loading profiling results:', error);
    return json([]);
  }
}

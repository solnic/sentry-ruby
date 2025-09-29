import { json } from '@sveltejs/kit';
import fs from 'fs';
import path from 'path';

const WORKSPACE = process.env.WORKSPACE || process.cwd();
const RESULTS_DIR = path.join(WORKSPACE, "results");
function extractPathMetadata(itemPath, resultsDir) {
  const relativePath = path.relative(resultsDir, itemPath);
  const parts = relativePath.split(path.sep);
  let version = null;
  let setupName = null;
  let commandName = null;
  if (parts.length >= 1) {
    const versionMatch = parts[0].match(/^version_(.+)$/);
    if (versionMatch) {
      version = versionMatch[1].replace(/_/g, ".");
    }
  }
  if (parts.length >= 2) {
    setupName = parts[1].replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }
  if (parts.length >= 3) {
    commandName = parts[2].replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }
  return { version, setupName, commandName };
}
async function findJsonFiles(dir, version = null, setupName = null, commandName = null) {
  const results = [];
  const gcStatsMap = /* @__PURE__ */ new Map();
  if (!fs.existsSync(dir)) {
    return results;
  }
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = fs.statSync(itemPath);
    if (!stats.isDirectory() && item.startsWith("gc_stats_") && item.endsWith(".json")) {
      try {
        const content = fs.readFileSync(itemPath, "utf8");
        const gcData = JSON.parse(content);
        gcStatsMap.set(dir, gcData);
      } catch (error) {
        console.warn(`Warning: Could not read GC stats ${item}:`, error.message);
      }
    }
  }
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = fs.statSync(itemPath);
    if (stats.isDirectory()) {
      const metadata = extractPathMetadata(itemPath, RESULTS_DIR);
      const subResults = await findJsonFiles(
        itemPath,
        metadata.version || version,
        metadata.setupName || setupName,
        metadata.commandName || commandName
      );
      results.push(...subResults);
    } else if (item.endsWith(".json")) {
      if (item.startsWith("firefox_analysis_")) {
        try {
          const content = fs.readFileSync(itemPath, "utf8");
          const result = JSON.parse(content);
          result._file = item;
          result._version = version || "unknown";
          result._setupName = setupName || "Unknown Setup";
          result._commandName = commandName || result.meta?.command || "Unknown Command";
          result._path = itemPath;
          result._sdkName = result.meta?.sdk?.name || "Unknown SDK";
          result._id = `${result._version}/${setupName || "default"}/${commandName || "default"}/${item}`;
          if (gcStatsMap.has(dir)) {
            result.gcStats = gcStatsMap.get(dir);
          }
          results.push(result);
        } catch (error) {
          console.warn(`Warning: Could not read ${item}:`, error.message);
        }
      }
    }
  }
  if (gcStatsMap.has(dir)) {
    const hasFirefoxResult = results.some((r) => r._path && path.dirname(r._path) === dir);
    if (!hasFirefoxResult) {
      const gcData = gcStatsMap.get(dir);
      const result = {
        meta: {
          sdk: {
            name: "Ruby SDK",
            version: version || "unknown"
          },
          command: commandName || "Unknown Command"
        },
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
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
        _file: `gc_stats_${commandName || "unknown"}.json`,
        _version: version || "unknown",
        _setupName: setupName || "Unknown Setup",
        _commandName: commandName || "Unknown Command",
        _path: dir,
        _sdkName: "Ruby SDK",
        _id: `${version || "unknown"}/${setupName || "default"}/${commandName || "default"}/gc_stats`,
        _isGCStatsOnly: true
      };
      results.push(result);
    }
  }
  return results;
}
async function GET() {
  try {
    console.log(`[API] Looking for results in: ${RESULTS_DIR}`);
    console.log(`[API] Workspace: ${WORKSPACE}`);
    const results = await findJsonFiles(RESULTS_DIR);
    results.sort((a, b) => b._file.localeCompare(a._file));
    console.log(`[API] Found ${results.length} result file(s)`);
    return json(results);
  } catch (error) {
    console.error("Error loading profiling results:", error);
    return json([]);
  }
}

export { GET };
//# sourceMappingURL=_server-DH0WKZBZ.js.map

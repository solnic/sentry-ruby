<script>
  import { calculatePercentageDifference } from "./utils.js";

  export let results = [];

  $: result1 = results[0];
  $: result2 = results[1];

  function getComparisonClass(diff) {
    if (diff > 5) return "worse";
    if (diff < -5) return "better";
    return "neutral";
  }

  function formatDifference(diff) {
    const sign = diff > 0 ? "+" : "";
    return `${sign}${diff.toFixed(1)}%`;
  }

  function formatDuration(ms) {
    if (ms < 1000) return `${ms.toFixed(1)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 B";
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(2)} MB`;
  }

  function formatNumber(num) {
    if (!num) return "0";
    return num.toLocaleString();
  }
</script>

{#if result1 && result2}
  <div class="comparison-card card">
    <div class="comparison-header">
      <h3>Performance Comparison</h3>
      <div class="comparison-meta">
        <div class="result-meta">
          <h4>{result1._file}</h4>
          <span class="sdk-badge">{result1._sdkName || "Unknown SDK"}</span>
          <span class="version-badge">v{result1._version}</span>
        </div>
        <span class="vs">vs</span>
        <div class="result-meta">
          <h4>{result2._file}</h4>
          <span class="sdk-badge">{result2._sdkName || "Unknown SDK"}</span>
          <span class="version-badge">v{result2._version}</span>
        </div>
      </div>
    </div>

    <div class="metrics-comparison">
      <div class="metric-section">
        <h4>Execution Time</h4>
        <div class="metric-row">
          <span class="metric-label">Average Duration</span>
          <span class="value-1"
            >{formatDuration(
              result1.aggregatedMetrics?.averageDurationMs || 0,
            )}</span
          >
          <span class="value-2"
            >{formatDuration(
              result2.aggregatedMetrics?.averageDurationMs || 0,
            )}</span
          >
          <span
            class="difference {getComparisonClass(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.averageDurationMs || 0,
                result2.aggregatedMetrics?.averageDurationMs || 0,
              ),
            )}"
          >
            {formatDifference(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.averageDurationMs || 0,
                result2.aggregatedMetrics?.averageDurationMs || 0,
              ),
            )}
          </span>
        </div>
      </div>

      <div class="metric-section">
        <h4>Profiling Samples</h4>
        <div class="metric-row">
          <span class="metric-label">Total Samples</span>
          <span class="value-1"
            >{(
              result1.aggregatedMetrics?.totalSamples || 0
            ).toLocaleString()}</span
          >
          <span class="value-2"
            >{(
              result2.aggregatedMetrics?.totalSamples || 0
            ).toLocaleString()}</span
          >
          <span
            class="difference {getComparisonClass(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.totalSamples || 0,
                result2.aggregatedMetrics?.totalSamples || 0,
              ),
            )}"
          >
            {formatDifference(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.totalSamples || 0,
                result2.aggregatedMetrics?.totalSamples || 0,
              ),
            )}
          </span>
        </div>
      </div>

      <div class="metric-section">
        <h4>Garbage Collection</h4>
        <div class="metric-row">
          <span class="metric-label">Total GC Pauses</span>
          <span class="value-1"
            >{result1.aggregatedMetrics?.gcMetrics?.totalPauses || 0}</span
          >
          <span class="value-2"
            >{result2.aggregatedMetrics?.gcMetrics?.totalPauses || 0}</span
          >
          <span
            class="difference {getComparisonClass(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.gcMetrics?.totalPauses || 0,
                result2.aggregatedMetrics?.gcMetrics?.totalPauses || 0,
              ),
            )}"
          >
            {formatDifference(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.gcMetrics?.totalPauses || 0,
                result2.aggregatedMetrics?.gcMetrics?.totalPauses || 0,
              ),
            )}
          </span>
        </div>
        <div class="metric-row">
          <span class="metric-label">Total GC Time</span>
          <span class="value-1"
            >{formatDuration(
              result1.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
            )}</span
          >
          <span class="value-2"
            >{formatDuration(
              result2.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
            )}</span
          >
          <span
            class="difference {getComparisonClass(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
                result2.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
              ),
            )}"
          >
            {formatDifference(
              calculatePercentageDifference(
                result1.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
                result2.aggregatedMetrics?.gcMetrics?.totalPauseTimeMs || 0,
              ),
            )}
          </span>
        </div>
      </div>

      {#if result1.gcStats || result2.gcStats}
        <div class="metric-section">
          <h4>Memory Usage</h4>
          {#if result1.gcStats?.memory?.peak_rss_bytes || result2.gcStats?.memory?.peak_rss_bytes}
            <div class="metric-row">
              <span class="metric-label">Peak Memory (RSS)</span>
              <span class="value-1"
                >{formatBytes(
                  result1.gcStats?.memory?.peak_rss_bytes || 0,
                )}</span
              >
              <span class="value-2"
                >{formatBytes(
                  result2.gcStats?.memory?.peak_rss_bytes || 0,
                )}</span
              >
              <span
                class="difference {getComparisonClass(
                  calculatePercentageDifference(
                    result1.gcStats?.memory?.peak_rss_bytes || 0,
                    result2.gcStats?.memory?.peak_rss_bytes || 0,
                  ),
                )}"
              >
                {formatDifference(
                  calculatePercentageDifference(
                    result1.gcStats?.memory?.peak_rss_bytes || 0,
                    result2.gcStats?.memory?.peak_rss_bytes || 0,
                  ),
                )}
              </span>
            </div>
          {/if}
          <div class="metric-row">
            <span class="metric-label">Objects Allocated</span>
            <span class="value-1"
              >{formatNumber(
                result1.gcStats?.gc_stats?.delta?.allocated_objects || 0,
              )}</span
            >
            <span class="value-2"
              >{formatNumber(
                result2.gcStats?.gc_stats?.delta?.allocated_objects || 0,
              )}</span
            >
            <span
              class="difference {getComparisonClass(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta?.allocated_objects || 0,
                  result2.gcStats?.gc_stats?.delta?.allocated_objects || 0,
                ),
              )}"
            >
              {formatDifference(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta?.allocated_objects || 0,
                  result2.gcStats?.gc_stats?.delta?.allocated_objects || 0,
                ),
              )}
            </span>
          </div>
          <div class="metric-row">
            <span class="metric-label">Heap Growth (slots)</span>
            <span class="value-1"
              >{formatNumber(
                result1.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
              )}</span
            >
            <span class="value-2"
              >{formatNumber(
                result2.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
              )}</span
            >
            <span
              class="difference {getComparisonClass(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
                  result2.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
                ),
              )}"
            >
              {formatDifference(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
                  result2.gcStats?.gc_stats?.delta?.heap_live_slots_change || 0,
                ),
              )}
            </span>
          </div>
          <div class="metric-row">
            <span class="metric-label">Malloc Increase</span>
            <span class="value-1"
              >{formatBytes(
                result1.gcStats?.gc_stats?.delta
                  ?.malloc_increase_bytes_change || 0,
              )}</span
            >
            <span class="value-2"
              >{formatBytes(
                result2.gcStats?.gc_stats?.delta
                  ?.malloc_increase_bytes_change || 0,
              )}</span
            >
            <span
              class="difference {getComparisonClass(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta
                    ?.malloc_increase_bytes_change || 0,
                  result2.gcStats?.gc_stats?.delta
                    ?.malloc_increase_bytes_change || 0,
                ),
              )}"
            >
              {formatDifference(
                calculatePercentageDifference(
                  result1.gcStats?.gc_stats?.delta
                    ?.malloc_increase_bytes_change || 0,
                  result2.gcStats?.gc_stats?.delta
                    ?.malloc_increase_bytes_change || 0,
                ),
              )}
            </span>
          </div>
        </div>
      {/if}
    </div>

    <div class="summary">
      <h4>Summary</h4>
      <p>
        {result2._file} ({result2._sdkName} v{result2._version}) performed
        {#if calculatePercentageDifference(result1.aggregatedMetrics?.averageDurationMs || 0, result2.aggregatedMetrics?.averageDurationMs || 0) < -5}
          <strong class="better">better</strong>
        {:else if calculatePercentageDifference(result1.aggregatedMetrics?.averageDurationMs || 0, result2.aggregatedMetrics?.averageDurationMs || 0) > 5}
          <strong class="worse">worse</strong>
        {:else}
          <strong class="neutral">similarly</strong>
        {/if}
        compared to {result1._file} ({result1._sdkName} v{result1._version}) in
        terms of execution time.
      </p>
    </div>
  </div>
{/if}

<style>
  .comparison-card {
    border: 1px solid #e2e8f0;
  }
  .comparison-header {
    margin-bottom: 2rem;
  }
  .comparison-header h3 {
    margin: 0 0 1rem 0;
    color: #2d3748;
  }
  .comparison-meta {
    display: flex;
    align-items: center;
    gap: 2rem;
  }
  .result-meta {
    flex: 1;
    text-align: center;
  }
  .result-meta h4 {
    margin: 0 0 0.5rem 0;
    color: #2d3748;
  }
  .vs {
    font-weight: bold;
    color: #4a5568;
    font-size: 1.125rem;
  }
  .sdk-badge,
  .version-badge {
    background: #4299e1;
    color: white;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
    margin: 0 0.25rem;
  }
  .version-badge {
    background: #48bb78;
  }
  .metrics-comparison {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    margin: 2rem 0;
  }
  .metric-section {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 1rem;
    background: #f8fafc;
  }
  .metric-section h4 {
    margin: 0 0 1rem 0;
    color: #2d3748;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 0.5rem;
  }
  .metric-row {
    display: grid;
    grid-template-columns: 1fr auto auto auto;
    gap: 1rem;
    align-items: center;
    padding: 0.5rem 0;
    border-bottom: 1px solid #e2e8f0;
  }
  .metric-row:last-child {
    border-bottom: none;
  }
  .metric-label {
    font-weight: 500;
    color: #4a5568;
  }
  .value-1,
  .value-2 {
    font-family: monospace;
    color: #2d3748;
    background: white;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    border: 1px solid #e2e8f0;
    min-width: 80px;
    text-align: center;
  }
  .difference {
    font-weight: bold;
    font-family: monospace;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    min-width: 60px;
    text-align: center;
  }
  .difference.better {
    background: #c6f6d5;
    color: #22543d;
  }
  .difference.worse {
    background: #fed7d7;
    color: #742a2a;
  }
  .difference.neutral {
    background: #e2e8f0;
    color: #4a5568;
  }
  .summary {
    margin-top: 2rem;
    padding: 1rem;
    background: #f7fafc;
    border-radius: 8px;
  }
  .summary h4 {
    margin: 0 0 0.5rem 0;
    color: #2d3748;
  }
  .summary p {
    margin: 0;
    color: #4a5568;
  }
  .summary .better {
    color: #22543d;
  }
  .summary .worse {
    color: #742a2a;
  }
  .summary .neutral {
    color: #4a5568;
  }
</style>

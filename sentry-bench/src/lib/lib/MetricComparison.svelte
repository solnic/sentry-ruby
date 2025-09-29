<script>
  import { formatMs, formatBytes, formatPercent, calculatePercentageDifference } from './utils.js';

  export let results = [];

  $: result1 = results[0];
  $: result2 = results[1];

  function getComparisonClass(diff) {
    if (diff > 5) return 'worse';
    if (diff < -5) return 'better';
    return 'neutral';
  }

  function formatDifference(diff) {
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toFixed(1)}%`;
  }
</script>

{#if result1 && result2}
  <div class="comparison-card card">
    <div class="comparison-header">
      <h3>Performance Comparison</h3>
      <div class="comparison-meta">
        <div class="result-meta">
          <h4>{result1.meta.test.name}</h4>
          <span class="sdk-badge">{result1.meta.sdk.name}</span>
        </div>
        <span class="vs">vs</span>
        <div class="result-meta">
          <h4>{result2.meta.test.name}</h4>
          <span class="sdk-badge">{result2.meta.sdk.name}</span>
        </div>
      </div>
    </div>

    <div class="metrics-comparison">
      <!-- Execution Time Comparison -->
      <div class="metric-section">
        <h4>Execution Time</h4>
        <div class="metric-row">
          <span class="metric-label">Average Time</span>
          <span class="value-1">{formatMs(result1.metrics.executionTime.averageMs)}</span>
          <span class="value-2">{formatMs(result2.metrics.executionTime.averageMs)}</span>
          <span class="difference {getComparisonClass(calculatePercentageDifference(result1.metrics.executionTime.averageMs, result2.metrics.executionTime.averageMs))}">
            {formatDifference(calculatePercentageDifference(result1.metrics.executionTime.averageMs, result2.metrics.executionTime.averageMs))}
          </span>
        </div>
        <div class="metric-row">
          <span class="metric-label">Total Time</span>
          <span class="value-1">{formatMs(result1.metrics.executionTime.totalMs)}</span>
          <span class="value-2">{formatMs(result2.metrics.executionTime.totalMs)}</span>
          <span class="difference {getComparisonClass(calculatePercentageDifference(result1.metrics.executionTime.totalMs, result2.metrics.executionTime.totalMs))}">
            {formatDifference(calculatePercentageDifference(result1.metrics.executionTime.totalMs, result2.metrics.executionTime.totalMs))}
          </span>
        </div>
      </div>

      <!-- Memory Usage Comparison -->
      <div class="metric-section">
        <h4>Memory Usage</h4>
        <div class="metric-row">
          <span class="metric-label">Peak Memory</span>
          <span class="value-1">{formatBytes(result1.metrics.memoryUsage.peakMb * 1024 * 1024)}</span>
          <span class="value-2">{formatBytes(result2.metrics.memoryUsage.peakMb * 1024 * 1024)}</span>
          <span class="difference {getComparisonClass(calculatePercentageDifference(result1.metrics.memoryUsage.peakMb, result2.metrics.memoryUsage.peakMb))}">
            {formatDifference(calculatePercentageDifference(result1.metrics.memoryUsage.peakMb, result2.metrics.memoryUsage.peakMb))}
          </span>
        </div>
      </div>

      <!-- CPU Usage Comparison -->
      <div class="metric-section">
        <h4>CPU Usage</h4>
        <div class="metric-row">
          <span class="metric-label">User CPU</span>
          <span class="value-1">{formatPercent(result1.metrics.cpuUsage.userPercent)}</span>
          <span class="value-2">{formatPercent(result2.metrics.cpuUsage.userPercent)}</span>
          <span class="difference {getComparisonClass(calculatePercentageDifference(result1.metrics.cpuUsage.userPercent, result2.metrics.cpuUsage.userPercent))}">
            {formatDifference(calculatePercentageDifference(result1.metrics.cpuUsage.userPercent, result2.metrics.cpuUsage.userPercent))}
          </span>
        </div>
        <div class="metric-row">
          <span class="metric-label">System CPU</span>
          <span class="value-1">{formatPercent(result1.metrics.cpuUsage.systemPercent)}</span>
          <span class="value-2">{formatPercent(result2.metrics.cpuUsage.systemPercent)}</span>
          <span class="difference {getComparisonClass(calculatePercentageDifference(result1.metrics.cpuUsage.systemPercent, result2.metrics.cpuUsage.systemPercent))}">
            {formatDifference(calculatePercentageDifference(result1.metrics.cpuUsage.systemPercent, result2.metrics.cpuUsage.systemPercent))}
          </span>
        </div>
      </div>
    </div>

    <div class="summary">
      <h4>Summary</h4>
      <p>
        {result2.meta.test.name} ({result2.meta.sdk.name}) performed
        {#if calculatePercentageDifference(result1.metrics.executionTime.averageMs, result2.metrics.executionTime.averageMs) < -5}
          <strong class="better">better</strong>
        {:else if calculatePercentageDifference(result1.metrics.executionTime.averageMs, result2.metrics.executionTime.averageMs) > 5}
          <strong class="worse">worse</strong>
        {:else}
          <strong class="neutral">similarly</strong>
        {/if}
        compared to {result1.meta.test.name} ({result1.meta.sdk.name}) in terms of execution time.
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

  .sdk-badge {
    background: #4299e1;
    color: white;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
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

  .value-1, .value-2 {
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
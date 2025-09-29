<script>
  import MetricCard from './MetricCard.svelte';
  import { formatBytes, formatMs, formatPercent } from './utils.js';

  export let results = [];

  function formatDate(timestamp) {
    return new Date(timestamp).toLocaleString();
  }
</script>

<div class="results-list">
  {#each results as result}
    <div class="result-card card">
      <div class="result-header">
        <div>
          <h3>{result.meta.test.name}</h3>
          <div class="meta-info">
            <span class="sdk-badge">{result.meta.sdk.name} {result.meta.sdk.version}</span>
            <span class="timestamp">{formatDate(result.meta.timestamp)}</span>
          </div>
        </div>
        <div class="iterations">
          {result.meta.test.iterations} iterations
        </div>
      </div>

      <div class="metrics-grid">
        <MetricCard
          title="Average Execution Time"
          value={formatMs(result.metrics.executionTime.averageMs)}
          color="#48bb78"
        />
        <MetricCard
          title="Total Execution Time"
          value={formatMs(result.metrics.executionTime.totalMs)}
          color="#4299e1"
        />
        <MetricCard
          title="Peak Memory"
          value={formatBytes(result.metrics.memoryUsage.peakMb * 1024 * 1024)}
          color="#ed8936"
        />
        <MetricCard
          title="CPU Usage"
          value={formatPercent(result.metrics.cpuUsage.userPercent)}
          color="#9f7aea"
        />
      </div>

      <div class="performance-details">
        <div class="detail-section">
          <h4>Execution Time</h4>
          <div class="detail-row">
            <span>Min: {formatMs(result.metrics.executionTime.minMs)}</span>
            <span>Max: {formatMs(result.metrics.executionTime.maxMs)}</span>
            <span>Std Dev: {formatMs(result.metrics.executionTime.stdDev)}</span>
          </div>
        </div>

        <div class="detail-section">
          <h4>Environment</h4>
          <div class="detail-row">
            <span>OS: {result.meta.environment.os}</span>
            <span>Arch: {result.meta.environment.arch}</span>
            <span>Runtime: {result.meta.environment.runtime}</span>
          </div>
        </div>
      </div>

      <div class="actions">
        <a href="/compare?result={encodeURIComponent(JSON.stringify(result))}" class="button secondary">
          Compare This Result
        </a>
      </div>
    </div>
  {/each}
</div>

<style>
  .results-list {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .result-card {
    border: 1px solid #e2e8f0;
  }

  .result-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 1rem;
  }

  .result-header h3 {
    margin: 0 0 0.5rem 0;
    color: #2d3748;
  }

  .meta-info {
    display: flex;
    gap: 1rem;
    align-items: center;
  }

  .sdk-badge {
    background: #4299e1;
    color: white;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
  }

  .timestamp {
    color: #718096;
    font-size: 0.875rem;
  }

  .iterations {
    background: #edf2f7;
    padding: 0.5rem;
    border-radius: 4px;
    font-size: 0.875rem;
    color: #4a5568;
  }

  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin: 1.5rem 0;
  }

  .performance-details {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin: 1rem 0;
    padding: 1rem;
    background: #f7fafc;
    border-radius: 4px;
  }

  .detail-section h4 {
    margin: 0 0 0.5rem 0;
    color: #4a5568;
    font-size: 0.875rem;
    font-weight: bold;
  }

  .detail-row {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .detail-row span {
    font-size: 0.75rem;
    color: #718096;
  }

  .actions {
    display: flex;
    gap: 1rem;
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid #e2e8f0;
  }
</style>
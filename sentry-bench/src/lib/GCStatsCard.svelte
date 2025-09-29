<script>
  export let gcStats;

  function formatNumber(num) {
    if (!num) return "0";
    return num.toLocaleString();
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 B";
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB`;
  }

  function formatDuration(ms) {
    if (!ms) return "0ms";
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  }
</script>

{#if gcStats}
  <div class="gc-stats-card">
    <h3>🧹 Memory & GC Statistics</h3>

    <div class="stats-grid">
      <!-- Peak Memory Usage -->
      {#if gcStats.memory?.peak_rss_bytes}
        <div class="stat-card highlight">
          <div class="stat-value">
            {formatBytes(gcStats.memory.peak_rss_bytes)}
          </div>
          <div class="stat-label">Peak Memory (RSS)</div>
        </div>
      {/if}

      <!-- Average Memory Usage -->
      {#if gcStats.memory?.avg_rss_bytes}
        <div class="stat-card">
          <div class="stat-value">
            {formatBytes(gcStats.memory.avg_rss_bytes)}
          </div>
          <div class="stat-label">Average Memory</div>
        </div>
      {/if}

      <!-- Execution Time -->
      <div class="stat-card {gcStats.memory ? '' : 'highlight'}">
        <div class="stat-value">
          {formatDuration(gcStats.execution_time_ms)}
        </div>
        <div class="stat-label">Execution Time</div>
      </div>

      <!-- GC Collections -->
      <div class="stat-card">
        <div class="stat-value">
          {formatNumber(gcStats.gc_stats?.delta?.gc_count)}
        </div>
        <div class="stat-label">GC Collections</div>
      </div>

      <!-- Objects Allocated -->
      <div class="stat-card {gcStats.memory ? '' : 'highlight'}">
        <div class="stat-value">
          {formatNumber(gcStats.gc_stats?.delta?.allocated_objects)}
        </div>
        <div class="stat-label">Objects Allocated</div>
      </div>

      <!-- Heap Growth -->
      <div class="stat-card">
        <div class="stat-value">
          {formatNumber(gcStats.gc_stats?.delta?.heap_live_slots_change)}
        </div>
        <div class="stat-label">Heap Slots Change</div>
      </div>

      <!-- Memory Pages -->
      <div class="stat-card">
        <div class="stat-value">
          {formatNumber(gcStats.gc_stats?.delta?.heap_allocated_pages_change)}
        </div>
        <div class="stat-label">Heap Pages Change</div>
      </div>

      <!-- Malloc Increase -->
      <div class="stat-card">
        <div class="stat-value">
          {formatBytes(gcStats.gc_stats?.delta?.malloc_increase_bytes_change)}
        </div>
        <div class="stat-label">Malloc Increase</div>
      </div>
    </div>

    <!-- Detailed Breakdown -->
    <details class="gc-details">
      <summary>📊 Detailed GC Metrics</summary>

      <div class="details-grid">
        <div class="detail-section">
          <h4>Initial State</h4>
          <div class="detail-row">
            <span class="label">GC Count:</span>
            <span class="value"
              >{formatNumber(gcStats.gc_stats?.initial?.count)}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Heap Live Slots:</span>
            <span class="value"
              >{formatNumber(gcStats.gc_stats?.initial?.heap_live_slots)}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Total Allocated Objects:</span>
            <span class="value"
              >{formatNumber(
                gcStats.gc_stats?.initial?.total_allocated_objects,
              )}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Heap Allocated Pages:</span>
            <span class="value"
              >{formatNumber(
                gcStats.gc_stats?.initial?.heap_allocated_pages,
              )}</span
            >
          </div>
        </div>

        <div class="detail-section">
          <h4>Final State</h4>
          <div class="detail-row">
            <span class="label">GC Count:</span>
            <span class="value"
              >{formatNumber(gcStats.gc_stats?.final?.count)}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Heap Live Slots:</span>
            <span class="value"
              >{formatNumber(gcStats.gc_stats?.final?.heap_live_slots)}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Total Allocated Objects:</span>
            <span class="value"
              >{formatNumber(
                gcStats.gc_stats?.final?.total_allocated_objects,
              )}</span
            >
          </div>
          <div class="detail-row">
            <span class="label">Heap Allocated Pages:</span>
            <span class="value"
              >{formatNumber(
                gcStats.gc_stats?.final?.heap_allocated_pages,
              )}</span
            >
          </div>
        </div>
      </div>
    </details>
  </div>
{/if}

<style>
  .gc-stats-card {
    background: white;
    border-radius: 8px;
    padding: 1.5rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    margin-bottom: 1.5rem;
  }

  .gc-stats-card h3 {
    margin: 0 0 1.5rem 0;
    color: #2d3748;
    font-size: 1.25rem;
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin-bottom: 1.5rem;
  }

  .stat-card {
    background: #f7fafc;
    border-radius: 6px;
    padding: 1rem;
    border-left: 3px solid #cbd5e0;
  }

  .stat-card.highlight {
    background: #ebf8ff;
    border-left-color: #4299e1;
  }

  .stat-value {
    font-size: 1.5rem;
    font-weight: 600;
    color: #2d3748;
    margin-bottom: 0.25rem;
  }

  .stat-label {
    font-size: 0.875rem;
    color: #718096;
  }

  .gc-details {
    border-top: 1px solid #e2e8f0;
    padding-top: 1rem;
  }

  .gc-details summary {
    cursor: pointer;
    font-weight: 500;
    color: #4299e1;
    padding: 0.5rem 0;
    user-select: none;
  }

  .gc-details summary:hover {
    color: #3182ce;
  }

  .details-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
    margin-top: 1rem;
  }

  .detail-section h4 {
    margin: 0 0 0.75rem 0;
    color: #4a5568;
    font-size: 1rem;
  }

  .detail-row {
    display: flex;
    justify-content: space-between;
    padding: 0.5rem 0;
    border-bottom: 1px solid #f7fafc;
  }

  .detail-row:last-child {
    border-bottom: none;
  }

  .detail-row .label {
    color: #718096;
    font-size: 0.875rem;
  }

  .detail-row .value {
    color: #2d3748;
    font-weight: 500;
    font-size: 0.875rem;
  }
</style>

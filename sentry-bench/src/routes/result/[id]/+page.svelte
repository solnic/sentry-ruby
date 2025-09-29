<script>
  import { page } from "$app/stores";
  import { onMount } from "svelte";
  import { formatMs, formatBytes, formatPercent } from "$lib/utils.js";
  import GCStatsCard from "$lib/GCStatsCard.svelte";
  import FirefoxProfileInsights from "$lib/FirefoxProfileInsights.svelte";

  let result = null;
  let loading = true;
  let error = null;

  onMount(async () => {
    try {
      const response = await fetch("/api/results");
      if (response.ok) {
        const results = await response.json();
        const resultId = $page.params.id;

        // Find the result by file name
        result = results.find((r) => r._file === resultId);

        if (!result) {
          error = "Result not found";
        }
      } else {
        error = "Failed to load results";
      }
    } catch (e) {
      error = "Error loading results: " + e.message;
    } finally {
      loading = false;
    }
  });

  function formatDuration(ms) {
    if (ms < 1) return `${(ms * 1000).toFixed(2)}μs`;
    if (ms < 1000) return `${ms.toFixed(2)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  }
</script>

<svelte:head>
  <title>Result Details - Sentry Bench</title>
</svelte:head>

<div class="detail-page">
  <div class="header">
    <a href="/" class="back-link">← Back to Dashboard</a>
    <h2>Profile Result Details</h2>
  </div>

  {#if loading}
    <div class="card">
      <p>Loading result details...</p>
    </div>
  {:else if error}
    <div class="card error">
      <p>{error}</p>
    </div>
  {:else if result}
    <div class="card">
      <h3>Overview</h3>
      <div class="overview-grid">
        <div class="overview-item">
          <span class="label">SDK:</span>
          <span class="value">{result._sdkName || "Unknown"}</span>
        </div>
        <div class="overview-item">
          <span class="label">Version:</span>
          <span class="value">{result._version || "Unknown"}</span>
        </div>
        <div class="overview-item">
          <span class="label">File:</span>
          <span class="value">{result._file}</span>
        </div>
        <div class="overview-item">
          <span class="label">Path:</span>
          <span class="value" title={result._path}>{result._path}</span>
        </div>
        {#if result.meta?.command}
          <div class="overview-item full-width">
            <span class="label">Command:</span>
            <span class="value"><code>{result.meta.command}</code></span>
          </div>
        {/if}
        {#if result.filter}
          <div class="overview-item full-width">
            <span class="label">Filter:</span>
            <span class="value"><code>{result.filter}</code></span>
          </div>
        {/if}
      </div>
    </div>

    <!-- GC Stats Card (if available) -->
    {#if result.gcStats}
      <GCStatsCard gcStats={result.gcStats} />
    {/if}

    {#if result.profile}
      <!-- Sentry Profile Envelope Format -->
      <div class="card">
        <h3>📊 Sentry Profile Data</h3>

        <div class="profile-stats">
          <div class="stat-card">
            <div class="stat-value">{result.profile.frames?.length || 0}</div>
            <div class="stat-label">Frames</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{result.profile.stacks?.length || 0}</div>
            <div class="stat-label">Stacks</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{result.profile.samples?.length || 0}</div>
            <div class="stat-label">Samples</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">
              {Object.keys(result.profile.thread_metadata || {}).length}
            </div>
            <div class="stat-label">Threads</div>
          </div>
        </div>

        {#if result.profile.frames && result.profile.frames.length > 0}
          <div class="frames-section">
            <h4>🔥 Top Frames</h4>
            <div class="frames-table">
              <table>
                <thead>
                  <tr>
                    <th>Function</th>
                    <th>Module</th>
                    <th>File</th>
                    <th>Line</th>
                    <th>In App</th>
                  </tr>
                </thead>
                <tbody>
                  {#each result.profile.frames.slice(0, 20) as frame}
                    <tr>
                      <td class="function-name" title={frame.function}
                        >{frame.function}</td
                      >
                      <td class="module-name">{frame.module || "-"}</td>
                      <td
                        class="file-name"
                        title={frame.abs_path || frame.filename}
                        >{frame.filename || "-"}</td
                      >
                      <td class="line-number">{frame.lineno || "-"}</td>
                      <td class="in-app">
                        {#if frame.in_app}
                          <span class="badge in-app-badge">✓</span>
                        {:else}
                          <span class="badge">-</span>
                        {/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        {/if}

        {#if result.profile.thread_metadata}
          <div class="threads-section">
            <h4>🧵 Thread Information</h4>
            <div class="threads-list">
              {#each Object.entries(result.profile.thread_metadata) as [threadId, metadata]}
                <div class="thread-item">
                  <span class="thread-id">Thread {threadId}</span>
                  <span class="thread-name">{metadata.name || "Unnamed"}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/if}

    {#if result.profilesAnalyzed}
      <!-- Firefox Profile Analysis Format -->
      <FirefoxProfileInsights
        firefoxAnalysis={result}
        vernierProfiles={result.results || []}
      />
    {/if}
  {/if}
</div>

<style>
  .detail-page {
    max-width: 1400px;
    margin: 0 auto;
    padding: 2rem;
  }

  .header {
    margin-bottom: 2rem;
  }

  .back-link {
    color: #4299e1;
    text-decoration: none;
    display: inline-block;
    margin-bottom: 1rem;
  }

  .back-link:hover {
    text-decoration: underline;
  }

  .card {
    background: white;
    border-radius: 8px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    padding: 1.5rem;
    margin-bottom: 1.5rem;
  }

  .error {
    border-left: 4px solid #e53e3e;
  }

  .overview-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1rem;
    margin-top: 1rem;
  }

  .overview-item {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .overview-item .label {
    font-size: 0.875rem;
    color: #718096;
    font-weight: 500;
  }

  .overview-item .value {
    font-size: 1rem;
    color: #2d3748;
    word-break: break-all;
  }

  .profile-stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 1rem;
    margin: 1rem 0;
  }

  .stat-card {
    background: #f7fafc;
    border-radius: 6px;
    padding: 1rem;
    text-align: center;
    border-left: 3px solid #4299e1;
  }

  .stat-value {
    font-size: 1.5rem;
    font-weight: bold;
    color: #2d3748;
  }

  .stat-label {
    font-size: 0.875rem;
    color: #718096;
    margin-top: 0.25rem;
  }

  .frames-section,
  .threads-section {
    margin-top: 1.5rem;
  }

  .frames-table {
    width: 100%;
    margin-top: 1rem;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
  }

  thead {
    background: #f7fafc;
  }

  th {
    padding: 0.75rem;
    text-align: left;
    font-weight: 600;
    color: #4a5568;
    border-bottom: 2px solid #e2e8f0;
  }

  td {
    padding: 0.75rem;
    border-bottom: 1px solid #e2e8f0;
  }

  tr:hover {
    background: #f7fafc;
  }

  .function-name {
    font-family: "Monaco", "Consolas", monospace;
    font-size: 0.8rem;
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .module-name,
  .file-name {
    font-size: 0.8rem;
    color: #718096;
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .line-number {
    text-align: right;
    color: #718096;
  }

  .badge {
    display: inline-block;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    background: #e2e8f0;
    color: #4a5568;
  }

  .in-app-badge {
    background: #48bb78;
    color: white;
  }

  .threads-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .thread-item {
    background: #f7fafc;
    padding: 0.75rem;
    border-radius: 4px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .thread-id {
    font-weight: 600;
    color: #2d3748;
  }

  .thread-name {
    color: #718096;
    font-size: 0.875rem;
  }

  .overview-item.full-width {
    grid-column: 1 / -1;
  }

  .overview-item code {
    background: #edf2f7;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-family: "Monaco", "Consolas", monospace;
    font-size: 0.85rem;
  }
</style>

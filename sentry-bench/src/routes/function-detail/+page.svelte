<script>
  import { page } from "$app/stores";
  import { onMount } from "svelte";

  let breakdown = null;
  let loading = true;
  let error = null;

  // Get params from URL search params
  $: profilePath = $page.url.searchParams.get("profile") || "";
  $: functionName = $page.url.searchParams.get("function") || "";

  onMount(async () => {
    if (!profilePath || !functionName) {
      error = "Missing profile or function parameter";
      loading = false;
      return;
    }

    console.log("Profile path:", profilePath);
    console.log("Function name:", functionName);

    try {
      const response = await fetch(
        `/api/function-details?profile=${encodeURIComponent(profilePath)}&function=${encodeURIComponent(functionName)}`,
      );

      if (!response.ok) {
        const data = await response.json();
        console.error("API error:", data);
        error = data.error || "Failed to load function details";
        if (data.details) {
          error += ` (${JSON.stringify(data.details)})`;
        }
        loading = false;
        return;
      }

      breakdown = await response.json();
      loading = false;
    } catch (err) {
      error = `Error loading function details: ${err.message}`;
      loading = false;
    }
  });

  function formatPercent(value) {
    return value.toFixed(2) + "%";
  }
</script>

<div class="container">
  <div class="header">
    <h1>🔍 Function Line-Level Analysis</h1>
    <a href="/" class="back-link">← Back to Dashboard</a>
  </div>

  {#if loading}
    <div class="loading">
      <p>Loading function details...</p>
    </div>
  {:else if error}
    <div class="error">
      <h2>Error</h2>
      <p>{error}</p>
    </div>
  {:else if breakdown}
    <div class="function-info">
      <div class="info-card">
        <h2>{breakdown.functionName}</h2>
        <div class="metadata">
          <div class="metadata-item">
            <span class="label">File:</span>
            <span class="value"><code>{breakdown.fileName}</code></span>
          </div>
          <div class="metadata-item">
            <span class="label">Total Samples:</span>
            <span class="value"
              >{breakdown.totalSamples.toLocaleString()} ({formatPercent(
                breakdown.percentage,
              )})</span
            >
          </div>
        </div>
      </div>
    </div>

    <div class="line-breakdown">
      <h3>📊 Line-by-Line Breakdown</h3>
      <p class="hint">
        Shows which lines within this function consumed the most CPU time
      </p>

      <table>
        <thead>
          <tr>
            <th>Line</th>
            <th>Samples</th>
            <th>% of Function</th>
            <th>Visual</th>
          </tr>
        </thead>
        <tbody>
          {#each breakdown.lines as line}
            <tr>
              <td class="line-number">
                <code>Line {line.lineNumber}</code>
              </td>
              <td class="sample-count">{line.sampleCount.toLocaleString()}</td>
              <td class="percentage">{formatPercent(line.percentage)}</td>
              <td class="visual">
                <div class="bar-container">
                  <div
                    class="bar"
                    style="width: {line.percentage}%"
                    title="{line.sampleCount} samples ({formatPercent(
                      line.percentage,
                    )})"
                  ></div>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<style>
  .container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 2rem;
    padding-bottom: 1rem;
    border-bottom: 2px solid #e5e7eb;
  }

  h1 {
    margin: 0;
    color: #1f2937;
    font-size: 2rem;
  }

  .back-link {
    color: #2563eb;
    text-decoration: none;
    font-size: 1rem;
    transition: color 0.2s;
  }

  .back-link:hover {
    color: #1d4ed8;
    text-decoration: underline;
  }

  .loading,
  .error {
    text-align: center;
    padding: 3rem;
    background: #f9fafb;
    border-radius: 8px;
  }

  .error {
    background: #fef2f2;
    color: #991b1b;
  }

  .function-info {
    margin-bottom: 2rem;
  }

  .info-card {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .info-card h2 {
    margin: 0 0 1rem 0;
    color: #1f2937;
    font-family: monospace;
    font-size: 1.5rem;
  }

  .metadata {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .metadata-item {
    display: flex;
    gap: 0.5rem;
  }

  .metadata-item .label {
    font-weight: 600;
    color: #6b7280;
    min-width: 120px;
  }

  .metadata-item .value {
    color: #1f2937;
  }

  .metadata-item code {
    background: #f3f4f6;
    padding: 0.125rem 0.375rem;
    border-radius: 3px;
    font-size: 0.875rem;
  }

  .line-breakdown {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .line-breakdown h3 {
    margin: 0 0 0.5rem 0;
    color: #1f2937;
  }

  .hint {
    margin: 0 0 1.5rem 0;
    font-size: 0.875rem;
    color: #6b7280;
    font-style: italic;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  thead {
    background: #f9fafb;
  }

  th {
    padding: 0.75rem 1rem;
    text-align: left;
    font-weight: 600;
    color: #374151;
    border-bottom: 2px solid #e5e7eb;
  }

  tbody tr {
    border-bottom: 1px solid #e5e7eb;
    transition: background-color 0.2s;
  }

  tbody tr:hover {
    background-color: #f9fafb;
  }

  td {
    padding: 0.75rem 1rem;
  }

  .line-number code {
    background: #f3f4f6;
    padding: 0.25rem 0.5rem;
    border-radius: 3px;
    font-weight: 600;
    color: #1f2937;
  }

  .sample-count {
    font-family: monospace;
    color: #374151;
  }

  .percentage {
    font-family: monospace;
    font-weight: 600;
    color: #2563eb;
  }

  .visual {
    width: 40%;
  }

  .bar-container {
    width: 100%;
    height: 24px;
    background: #f3f4f6;
    border-radius: 4px;
    overflow: hidden;
  }

  .bar {
    height: 100%;
    background: linear-gradient(90deg, #3b82f6, #2563eb);
    transition: width 0.3s ease;
    min-width: 2px;
  }
</style>

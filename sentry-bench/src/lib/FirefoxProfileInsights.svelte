<script>
  import { onMount } from "svelte";
  import Chart from "chart.js/auto";
  import { formatMs, formatBytes, formatPercent } from "./utils.js";

  export let firefoxAnalysis = null;
  export let vernierProfiles = [];

  let gcChartCanvas;
  let functionChartCanvas;
  let threadChartCanvas;
  let gcChart;
  let functionChart;
  let threadChart;

  onMount(() => {
    if (firefoxAnalysis) {
      createGcChart();
      createFunctionChart();
      createThreadChart();
    }
  });

  function createGcChart() {
    if (!gcChartCanvas || !firefoxAnalysis?.aggregatedMetrics?.gcMetrics)
      return;

    const ctx = gcChartCanvas.getContext("2d");
    const gcMetrics = firefoxAnalysis.aggregatedMetrics.gcMetrics;

    gcChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: ["GC Pause Time", "Execution Time"],
        datasets: [
          {
            data: [
              gcMetrics.totalPauseTimeMs,
              Math.max(
                0,
                firefoxAnalysis.aggregatedMetrics.totalDurationMs -
                  gcMetrics.totalPauseTimeMs,
              ),
            ],
            backgroundColor: ["#ef4444", "#10b981"],
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: "GC Impact Analysis",
            font: { size: 14, weight: "bold" },
          },
          legend: {
            position: "bottom",
          },
        },
      },
    });
  }

  function createFunctionChart() {
    if (!functionChartCanvas || !firefoxAnalysis?.topFunctions) return;

    const ctx = functionChartCanvas.getContext("2d");
    const topFunctions = firefoxAnalysis.topFunctions.slice(0, 10);

    functionChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: topFunctions.map((f) =>
          f.name.length > 30 ? f.name.substring(0, 30) + "..." : f.name,
        ),
        datasets: [
          {
            label: "Sample Count",
            data: topFunctions.map((f) => f.sampleCount),
            backgroundColor: topFunctions.map((f) =>
              getCategoryColor(f.category),
            ),
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        plugins: {
          title: {
            display: true,
            text: "Top Functions by Sample Count",
            font: { size: 14, weight: "bold" },
          },
          legend: {
            display: false,
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Sample Count",
            },
          },
        },
      },
    });
  }

  function createThreadChart() {
    if (
      !threadChartCanvas ||
      !firefoxAnalysis?.aggregatedMetrics?.threadMetrics
    )
      return;

    const ctx = threadChartCanvas.getContext("2d");
    const threadMetrics = firefoxAnalysis.aggregatedMetrics.threadMetrics;

    threadChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Total Threads", "Active Threads"],
        datasets: [
          {
            label: "Thread Count",
            data: [threadMetrics.totalThreads, threadMetrics.activeThreads],
            backgroundColor: ["#3b82f6", "#10b981"],
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: "Thread Activity Summary",
            font: { size: 14, weight: "bold" },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Thread Count",
            },
          },
        },
      },
    });
  }

  function getCategoryColor(category) {
    const colors = {
      Ruby: "#dc2626",
      Rails: "#059669",
      gem: "#7c3aed",
      stdlib: "#ea580c",
      cfunc: "#eab308",
      GC: "#ef4444",
      Idle: "#6b7280",
      Stalled: "#f59e0b",
    };
    return colors[category] || "#6b7280";
  }

  function formatDuration(ms) {
    if (ms < 1000) return `${ms.toFixed(1)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  }
</script>

{#if firefoxAnalysis}
  <div class="firefox-insights">
    <div class="insights-header">
      <h3>🔥 Firefox Profiler Analysis</h3>
      <p>
        Detailed insights from {firefoxAnalysis.profilesAnalyzed} Vernier profile(s)
      </p>
    </div>

    <!-- Summary Cards -->
    <div class="summary-grid">
      <div class="summary-card">
        <div class="summary-value">
          {firefoxAnalysis.aggregatedMetrics.totalSamples.toLocaleString()}
        </div>
        <div class="summary-label">Total Samples</div>
      </div>
      <div class="summary-card">
        <div class="summary-value">
          {formatDuration(firefoxAnalysis.aggregatedMetrics.totalDurationMs)}
        </div>
        <div class="summary-label">Total Duration</div>
      </div>
      <div class="summary-card">
        <div class="summary-value">
          {firefoxAnalysis.aggregatedMetrics.gcMetrics.totalPauses}
        </div>
        <div class="summary-label">GC Pauses</div>
      </div>
      <div class="summary-card">
        <div class="summary-value">
          {formatDuration(
            firefoxAnalysis.aggregatedMetrics.gcMetrics.totalPauseTimeMs,
          )}
        </div>
        <div class="summary-label">GC Pause Time</div>
      </div>
    </div>

    <!-- Charts Grid -->
    <div class="charts-grid">
      <div class="chart-container">
        <canvas bind:this={gcChartCanvas} width="400" height="300"></canvas>
      </div>
      <div class="chart-container">
        <canvas bind:this={threadChartCanvas} width="400" height="300"></canvas>
      </div>
    </div>

    <div class="chart-container full-width">
      <canvas bind:this={functionChartCanvas} width="800" height="400"></canvas>
    </div>

    <!-- Detailed Analysis -->
    <div class="analysis-details">
      <div class="detail-section">
        <h4>🧵 Thread Analysis</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-label">Total Threads:</span>
            <span class="detail-value"
              >{firefoxAnalysis.aggregatedMetrics.threadMetrics
                .totalThreads}</span
            >
          </div>
          <div class="detail-item">
            <span class="detail-label">Active Threads:</span>
            <span class="detail-value"
              >{firefoxAnalysis.aggregatedMetrics.threadMetrics
                .activeThreads}</span
            >
          </div>
          <div class="detail-item">
            <span class="detail-label">Avg Threads/Profile:</span>
            <span class="detail-value"
              >{firefoxAnalysis.aggregatedMetrics.threadMetrics.averageThreadsPerProfile.toFixed(
                1,
              )}</span
            >
          </div>
        </div>
      </div>

      <div class="detail-section">
        <h4>🗑️ Garbage Collection</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-label">Total Pauses:</span>
            <span class="detail-value"
              >{firefoxAnalysis.aggregatedMetrics.gcMetrics.totalPauses}</span
            >
          </div>
          <div class="detail-item">
            <span class="detail-label">Average Pause:</span>
            <span class="detail-value"
              >{formatDuration(
                firefoxAnalysis.aggregatedMetrics.gcMetrics.averagePauseMs,
              )}</span
            >
          </div>
          <div class="detail-item">
            <span class="detail-label">GC Overhead:</span>
            <span class="detail-value"
              >{(
                (firefoxAnalysis.aggregatedMetrics.gcMetrics.totalPauseTimeMs /
                  firefoxAnalysis.aggregatedMetrics.totalDurationMs) *
                100
              ).toFixed(2)}%</span
            >
          </div>
        </div>
      </div>
    </div>

    <!-- Top Functions Table -->
    <div class="functions-table">
      <h4>🔥 Performance Hotspots</h4>
      <p class="hotspots-hint">
        💡 Click on a function name to see line-by-line breakdown
      </p>
      <table>
        <thead>
          <tr>
            <th>Function</th>
            <th>Samples</th>
            <th>Percentage</th>
            <th>Category</th>
            <th>File</th>
          </tr>
        </thead>
        <tbody>
          {#each firefoxAnalysis.topFunctions.slice(0, 10) as func}
            <tr class="hotspot-row">
              <td class="function-name" title={func.name}>
                {#if vernierProfiles.length > 0 && vernierProfiles[0].firefox_profile}
                  <a
                    href="/function-detail?profile={encodeURIComponent(
                      vernierProfiles[0].firefox_profile,
                    )}&function={encodeURIComponent(func.name)}"
                    class="function-link"
                    title="View line-by-line breakdown"
                  >
                    {func.name}
                  </a>
                {:else}
                  {func.name}
                {/if}
              </td>
              <td class="sample-count">{func.sampleCount.toLocaleString()}</td>
              <td class="percentage">{func.percentage.toFixed(2)}%</td>
              <td class="category">
                <span
                  class="category-badge"
                  style="background-color: {getCategoryColor(func.category)}"
                  >{func.category}</span
                >
              </td>
              <td class="file-name" title={func.fileName}>{func.fileName}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <!-- Profile Files -->
    <div class="profile-files">
      <h4>📁 Profile Files</h4>
      <div class="file-list">
        {#each vernierProfiles as profile}
          <div class="file-item">
            <div class="file-name">{profile.firefox_profile}</div>
            {#if profile.analysis}
              <div class="file-stats">
                {profile.analysis.executionMetrics.sampleCount} samples •
                {formatDuration(
                  profile.analysis.executionMetrics.totalDurationMs,
                )} •
                {profile.analysis.gcAnalysis.totalPauses} GC pauses
              </div>
            {/if}
            {#if profile.analysisError}
              <div class="file-error">
                Analysis failed: {profile.analysisError}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </div>
  </div>
{:else}
  <div class="no-analysis">
    <h3>No Firefox Profile Analysis Available</h3>
    <p>Run profiling with Vernier to see detailed Firefox profiler insights.</p>
  </div>
{/if}

<style>
  .firefox-insights {
    margin: 2rem 0;
  }

  .insights-header {
    margin-bottom: 1.5rem;
  }

  .insights-header h3 {
    margin: 0 0 0.5rem 0;
    color: #1f2937;
    font-size: 1.5rem;
  }

  .insights-header p {
    margin: 0;
    color: #6b7280;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin-bottom: 2rem;
  }

  .summary-card {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
    text-align: center;
  }

  .summary-value {
    font-size: 2rem;
    font-weight: bold;
    color: #1f2937;
    margin-bottom: 0.5rem;
  }

  .summary-label {
    color: #6b7280;
    font-size: 0.875rem;
  }

  .charts-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
    gap: 2rem;
    margin-bottom: 2rem;
  }

  .chart-container {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1rem;
    height: 350px;
  }

  .chart-container.full-width {
    grid-column: 1 / -1;
    height: 450px;
  }

  .analysis-details {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 2rem;
    margin-bottom: 2rem;
  }

  .detail-section {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
  }

  .detail-section h4 {
    margin: 0 0 1rem 0;
    color: #1f2937;
  }

  .detail-grid {
    display: grid;
    gap: 0.75rem;
  }

  .detail-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .detail-label {
    color: #6b7280;
  }

  .detail-value {
    font-weight: 600;
    color: #1f2937;
  }

  .functions-table {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
    margin-bottom: 2rem;
  }

  .functions-table h4 {
    margin: 0 0 0.5rem 0;
    color: #1f2937;
  }

  .hotspots-hint {
    margin: 0 0 1rem 0;
    font-size: 0.875rem;
    color: #6b7280;
    font-style: italic;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  .hotspot-row {
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .hotspot-row:hover {
    background-color: #f9fafb;
  }

  th,
  td {
    text-align: left;
    padding: 0.75rem;
    border-bottom: 1px solid #e5e7eb;
  }

  th {
    background: #f9fafb;
    font-weight: 600;
    color: #374151;
  }

  .function-name {
    font-family: monospace;
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .function-link {
    color: #2563eb;
    text-decoration: none;
    transition: color 0.2s;
  }

  .function-link:hover {
    color: #1d4ed8;
    text-decoration: underline;
  }

  .sample-count {
    text-align: right;
    font-weight: 600;
  }

  .percentage {
    text-align: right;
  }

  .category-badge {
    display: inline-block;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    color: white;
    font-size: 0.75rem;
    font-weight: 600;
  }

  .file-name {
    font-family: monospace;
    font-size: 0.875rem;
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .profile-files {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
  }

  .profile-files h4 {
    margin: 0 0 1rem 0;
    color: #1f2937;
  }

  .file-list {
    display: grid;
    gap: 1rem;
  }

  .file-item {
    padding: 1rem;
    background: #f9fafb;
    border-radius: 6px;
  }

  .file-item .file-name {
    font-weight: 600;
    margin-bottom: 0.5rem;
    max-width: none;
  }

  .file-stats {
    font-size: 0.875rem;
    color: #6b7280;
  }

  .file-error {
    font-size: 0.875rem;
    color: #dc2626;
    margin-top: 0.5rem;
  }

  .no-analysis {
    text-align: center;
    padding: 3rem;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
  }

  .no-analysis h3 {
    margin: 0 0 1rem 0;
    color: #6b7280;
  }

  .no-analysis p {
    margin: 0;
    color: #9ca3af;
  }
</style>

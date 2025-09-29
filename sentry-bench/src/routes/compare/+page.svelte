<script>
  import { onMount } from "svelte";
  import ComparisonChart from "../../lib/ComparisonChart.svelte";
  import MetricComparison from "../../lib/MetricComparison.svelte";

  let results = [];
  let selectedResults = [];
  let loading = true;
  let error = null;
  let groupedResults = {};
  let expandedGroups = {};

  onMount(async () => {
    try {
      const response = await fetch("/api/results");
      if (response.ok) {
        results = await response.json();

        // Check if a specific result was passed in the URL
        const urlParams = new URLSearchParams(window.location.search);
        const resultParam = urlParams.get("result");
        if (resultParam) {
          const preselectedResult = JSON.parse(decodeURIComponent(resultParam));
          selectedResults = [preselectedResult];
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

  // Group results by scenario (setupName + commandName)
  $: {
    groupedResults = {};
    results.forEach((result) => {
      const scenarioKey = `${result._setupName || "Unknown"} - ${result._commandName || "Default"}`;
      if (!groupedResults[scenarioKey]) {
        groupedResults[scenarioKey] = [];
        expandedGroups[scenarioKey] = true; // Expand all groups by default
      }
      groupedResults[scenarioKey].push(result);
    });

    // Sort results within each group by version (newest first)
    Object.keys(groupedResults).forEach((key) => {
      groupedResults[key].sort((a, b) => {
        // Sort by version, then by timestamp
        const versionCompare = b._version.localeCompare(a._version, undefined, {
          numeric: true,
        });
        if (versionCompare !== 0) return versionCompare;
        return new Date(b.timestamp) - new Date(a.timestamp);
      });
    });
  }

  function toggleGroup(scenarioKey) {
    expandedGroups[scenarioKey] = !expandedGroups[scenarioKey];
  }

  function addToComparison(result) {
    if (selectedResults.length < 2 && !selectedResults.includes(result)) {
      selectedResults = [...selectedResults, result];
    }
  }

  function removeFromComparison(result) {
    selectedResults = selectedResults.filter((r) => r !== result);
  }

  function clearComparison() {
    selectedResults = [];
  }

  $: canCompare = selectedResults.length === 2;
</script>

<svelte:head>
  <title>Sentry Bench - Compare Results</title>
</svelte:head>

<div class="compare-page">
  <div class="header">
    <h2>Compare Profiling Results</h2>
    <p>Select up to 2 results to compare their performance metrics</p>
  </div>

  {#if loading}
    <div class="card">
      <p>Loading profiling results...</p>
    </div>
  {:else if error}
    <div class="card error">
      <p>{error}</p>
    </div>
  {:else if results.length === 0}
    <div class="card">
      <h3>No profiling results found</h3>
      <p>Run some profiling tests to compare results here.</p>
    </div>
  {:else}
    <div class="comparison-interface">
      <!-- Selection Panel -->
      <div class="selection-panel card">
        <div class="panel-header">
          <h3>
            Available Results ({results.length} results, {Object.keys(
              groupedResults,
            ).length} scenarios)
          </h3>
          {#if selectedResults.length > 0}
            <button class="button secondary" on:click={clearComparison}>
              Clear Selection
            </button>
          {/if}
        </div>

        <div class="scenarios-list">
          {#each Object.entries(groupedResults) as [scenarioKey, scenarioResults]}
            <div class="scenario-group">
              <button
                class="scenario-header"
                on:click={() => toggleGroup(scenarioKey)}
              >
                <span class="toggle-icon">
                  {expandedGroups[scenarioKey] ? "▼" : "▶"}
                </span>
                <span class="scenario-name">{scenarioKey}</span>
                <span class="scenario-count"
                  >({scenarioResults.length} results)</span
                >
              </button>

              {#if expandedGroups[scenarioKey]}
                <div class="results-grid">
                  {#each scenarioResults as result}
                    <div
                      class="result-item"
                      class:selected={selectedResults.includes(result)}
                    >
                      <div class="result-info">
                        <div class="result-title">
                          <span class="version-badge">v{result._version}</span>
                          <span class="sdk-badge"
                            >{result._sdkName || "Unknown SDK"}</span
                          >
                        </div>
                        <div class="result-meta">
                          <span class="timestamp"
                            >{new Date(result.timestamp).toLocaleString()}</span
                          >
                        </div>
                        <div class="quick-metrics">
                          <span>Profiles: {result.profilesAnalyzed || 0}</span>
                          <span
                            >Samples: {result.aggregatedMetrics?.totalSamples?.toLocaleString() ||
                              0}</span
                          >
                          {#if result.gcStats}
                            <span
                              >Memory: {(
                                result.gcStats.memory?.peak_rss_bytes /
                                1024 /
                                1024
                              ).toFixed(2)} MB</span
                            >
                          {/if}
                        </div>
                      </div>

                      <div class="result-actions">
                        {#if selectedResults.includes(result)}
                          <button
                            class="button secondary"
                            on:click={() => removeFromComparison(result)}
                          >
                            Remove
                          </button>
                        {:else if selectedResults.length < 2}
                          <button
                            class="button"
                            on:click={() => addToComparison(result)}
                          >
                            Add
                          </button>
                        {:else}
                          <button class="button" disabled> Max 2 </button>
                        {/if}
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <!-- Comparison Results -->
      {#if canCompare}
        <div class="comparison-results">
          <MetricComparison results={selectedResults} />
          <ComparisonChart results={selectedResults} />
        </div>
      {:else if selectedResults.length === 1}
        <div class="card">
          <h3>Select one more result to compare</h3>
          <p>
            You have selected 1 result. Choose another result from the list
            above to see a detailed comparison.
          </p>
        </div>
      {:else}
        <div class="card">
          <h3>Select results to compare</h3>
          <p>
            Choose 2 results from the list above to see a detailed performance
            comparison.
          </p>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .compare-page {
    max-width: 1200px;
    margin: 0 auto;
  }

  .header {
    margin-bottom: 2rem;
  }

  .header h2 {
    margin: 0 0 0.5rem 0;
    color: #2d3748;
  }

  .header p {
    color: #718096;
    margin: 0;
  }

  .comparison-interface {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .selection-panel {
    border: 1px solid #e2e8f0;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  .panel-header h3 {
    margin: 0;
    color: #2d3748;
  }

  .scenarios-list {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .scenario-group {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
  }

  .scenario-header {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem;
    background: #f7fafc;
    border: none;
    cursor: pointer;
    font-size: 1rem;
    font-weight: 600;
    color: #2d3748;
    transition: background 0.2s;
  }

  .scenario-header:hover {
    background: #edf2f7;
  }

  .toggle-icon {
    color: #4a5568;
    font-size: 0.875rem;
    width: 1rem;
    display: inline-block;
  }

  .scenario-name {
    flex: 1;
    text-align: left;
  }

  .scenario-count {
    color: #718096;
    font-size: 0.875rem;
    font-weight: 500;
  }

  .results-grid {
    display: grid;
    gap: 0.75rem;
    padding: 1rem;
    background: white;
  }

  .result-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.875rem;
    border: 2px solid #e2e8f0;
    border-radius: 6px;
    background: #f8fafc;
    transition: all 0.2s;
  }

  .result-item:hover {
    border-color: #cbd5e0;
  }

  .result-item.selected {
    border-color: #4299e1;
    background: #ebf8ff;
  }

  .result-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .version-badge {
    background: #805ad5;
    color: white;
    padding: 0.125rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
  }

  .result-meta {
    display: flex;
    gap: 1rem;
    align-items: center;
    margin-bottom: 0.5rem;
  }

  .sdk-badge {
    background: #4299e1;
    color: white;
    padding: 0.125rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
  }

  .timestamp {
    color: #718096;
    font-size: 0.75rem;
  }

  .quick-metrics {
    display: flex;
    gap: 1rem;
  }

  .quick-metrics span {
    color: #4a5568;
    font-size: 0.75rem;
  }

  .comparison-results {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .error {
    border-left: 4px solid #e53e3e;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>

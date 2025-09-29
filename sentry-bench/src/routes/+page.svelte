<script>
  import { onMount } from "svelte";
  import MetricCard from "../lib/MetricCard.svelte";
  import FirefoxProfileInsights from "../lib/FirefoxProfileInsights.svelte";
  import GCStatsCard from "../lib/GCStatsCard.svelte";

  let results = [];
  let groupedResults = {};
  let loading = true;
  let error = null;

  // UI state
  let selectedVersion = null;
  let selectedSetup = null;
  let selectedCommand = null;
  let versions = [];
  let setups = [];
  let commands = [];

  onMount(async () => {
    try {
      const response = await fetch("/api/results");
      if (response.ok) {
        results = await response.json();
        groupedResults = groupResultsByVersionAndSetup(results);

        // Initialize versions, setups, and select first ones
        versions = Object.keys(groupedResults).sort();
        if (versions.length > 0) {
          selectedVersion = versions[0];
          updateSetupsForVersion();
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

  function groupResultsByVersionAndSetup(results) {
    const grouped = {};

    for (const result of results) {
      const version = result._version || "unknown";
      const setup = result._setupName || "Unknown Setup";

      if (!grouped[version]) {
        grouped[version] = {};
      }

      if (!grouped[version][setup]) {
        grouped[version][setup] = [];
      }

      grouped[version][setup].push(result);
    }

    return grouped;
  }

  function updateSetupsForVersion() {
    if (selectedVersion && groupedResults[selectedVersion]) {
      setups = Object.keys(groupedResults[selectedVersion]);
      if (setups.length > 0) {
        selectedSetup = setups[0];
        updateCommandsForSetup();
      }
    }
  }

  function updateCommandsForSetup() {
    if (
      selectedVersion &&
      selectedSetup &&
      groupedResults[selectedVersion]?.[selectedSetup]
    ) {
      const setupResults = groupedResults[selectedVersion][selectedSetup];
      commands = setupResults.map((r) => r._commandName);
      if (commands.length > 0) {
        selectedCommand = commands[0];
      }
    }
  }

  function selectVersion(version) {
    selectedVersion = version;
    updateSetupsForVersion();
  }

  function selectSetup(setup) {
    selectedSetup = setup;
    updateCommandsForSetup();
  }

  function selectCommand(command) {
    selectedCommand = command;
  }

  $: currentResult =
    selectedVersion && selectedSetup && selectedCommand
      ? groupedResults[selectedVersion]?.[selectedSetup]?.find(
          (r) => r._commandName === selectedCommand,
        )
      : null;
</script>

<svelte:head>
  <title>Sentry Bench - Dashboard</title>
</svelte:head>

<div class="dashboard">
  <div class="header">
    <h2>Performance Dashboard</h2>
    <p>View and compare Sentry SDK profiling results</p>
  </div>

  {#if loading}
    <div class="card">
      <p>Loading profiling results...</p>
    </div>
  {:else if error}
    <div class="card error">
      <p>{error}</p>
      <p>
        <em
          >Make sure to run some profiling tests first with: <code
            >sentry-bench profile</code
          ></em
        >
      </p>
    </div>
  {:else if results.length === 0}
    <div class="card">
      <h3>No profiling results found</h3>
      <p>Run some profiling tests to see results here:</p>
      <pre><code
          >sentry-bench profile &lt;test-path&gt; -t &lt;test-name&gt; -i &lt;iterations&gt;</code
        ></pre>
    </div>
  {:else}
    <!-- Tab-based navigation -->
    <div class="tabs-container">
      <!-- Version tabs on the left, Scenario selector on the right -->
      <div class="tabs-header">
        <div class="version-tabs">
          {#each versions as version}
            <button
              class="tab-button"
              class:active={selectedVersion === version}
              on:click={() => selectVersion(version)}
            >
              Version {version}
            </button>
          {/each}
        </div>

        <div class="scenario-selector">
          <label for="scenario-select">Scenario:</label>
          <select
            id="scenario-select"
            bind:value={selectedSetup}
            on:change={() => updateCommandsForSetup()}
          >
            {#each setups as setup}
              <option value={setup}>{setup}</option>
            {/each}
          </select>
        </div>
      </div>

      <!-- Command tabs -->
      <div class="command-tabs">
        {#each commands as command}
          <button
            class="command-tab-button"
            class:active={selectedCommand === command}
            on:click={() => selectCommand(command)}
          >
            {command}
          </button>
        {/each}
      </div>

      <!-- Result display -->
      {#if currentResult}
        <div class="result-content card">
          <div class="result-header">
            <div>
              <h3>{currentResult._setupName}</h3>
              <p class="result-meta-info">
                <span class="version-badge">v{currentResult._version}</span>
                <span class="command-badge">{currentResult._commandName}</span>
                <span class="timestamp"
                  >{new Date(currentResult.timestamp).toLocaleString()}</span
                >
              </p>
            </div>
            <a
              href="/result/{encodeURIComponent(currentResult._file)}"
              class="view-details-btn"
            >
              View Full Details →
            </a>
          </div>

          {#if currentResult._isGCStatsOnly}
            <!-- GC Stats only result -->
            <GCStatsCard gcStats={currentResult.gcStats} />
          {:else if currentResult.profilesAnalyzed}
            <!-- Vernier profiling result -->
            <p class="analysis-summary">
              Analyzed {currentResult.profilesAnalyzed} profile(s)
            </p>

            {#if currentResult.gcStats}
              <GCStatsCard gcStats={currentResult.gcStats} />
            {/if}

            <FirefoxProfileInsights
              firefoxAnalysis={currentResult}
              vernierProfiles={currentResult.results || []}
            />
          {:else if currentResult.profile}
            <!-- Sentry Profile Envelope -->
            <p>Sentry Profile Envelope</p>
            <div class="quick-stats">
              <span>📊 {currentResult.profile.frames?.length || 0} frames</span>
              <span
                >📈 {currentResult.profile.samples?.length || 0} samples</span
              >
              <span
                >🧵 {Object.keys(currentResult.profile.thread_metadata || {})
                  .length} threads</span
              >
            </div>
          {:else}
            <p>Profile data available</p>
          {/if}
        </div>
      {:else}
        <div class="card">
          <p>No result selected</p>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .dashboard {
    max-width: 1400px;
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

  .error {
    border-left: 4px solid #e53e3e;
  }

  /* Version Section */
  .version-section {
    margin-bottom: 3rem;
  }

  .version-header {
    margin: 0 0 1.5rem 0;
    padding-bottom: 0.75rem;
    border-bottom: 2px solid #e2e8f0;
  }

  .version-badge-large {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    font-size: 1.25rem;
    font-weight: 600;
  }

  /* Setup Section */
  .setup-section {
    margin-bottom: 2rem;
    background: #f7fafc;
    border: 1px solid #e2e8f0;
  }

  .setup-header {
    margin: 0 0 1rem 0;
    color: #2d3748;
    font-size: 1.25rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .setup-icon {
    font-size: 1.5rem;
  }

  /* Commands Grid */
  .commands-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
    gap: 1.5rem;
  }

  .command-card {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 1.5rem;
    transition: box-shadow 0.2s;
  }

  .command-card:hover {
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  }

  .command-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid #e2e8f0;
  }

  .command-header h4 {
    margin: 0;
    color: #2d3748;
    font-size: 1rem;
  }

  .view-details-btn-small {
    background: #4299e1;
    color: white;
    padding: 0.375rem 0.75rem;
    border-radius: 4px;
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 500;
    transition: background 0.2s;
  }

  .view-details-btn-small:hover {
    background: #3182ce;
  }

  .analysis-info {
    font-size: 0.875rem;
    color: #718096;
    margin: 0 0 1rem 0;
  }

  .quick-stats {
    display: flex;
    gap: 1rem;
    margin-top: 0.5rem;
    font-size: 0.875rem;
    color: #718096;
  }

  .command-info,
  .filter-info {
    margin-top: 0.5rem;
    font-size: 0.875rem;
    color: #4a5568;
  }

  .command-info code,
  .filter-info code {
    background: #edf2f7;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-family: "Monaco", "Consolas", monospace;
    font-size: 0.8rem;
  }

  code {
    background: #edf2f7;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-family: "Monaco", "Consolas", monospace;
  }

  pre {
    background: #2d3748;
    color: #e2e8f0;
    padding: 1rem;
    border-radius: 4px;
    overflow-x: auto;
  }

  /* Tab-based navigation */
  .tabs-container {
    background: white;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    overflow: hidden;
  }

  .tabs-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.5rem;
    background: #f8fafc;
    border-bottom: 2px solid #e2e8f0;
  }

  .version-tabs {
    display: flex;
    gap: 0.5rem;
  }

  .tab-button {
    padding: 0.75rem 1.5rem;
    border: none;
    background: white;
    color: #4a5568;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.2s;
    border: 2px solid transparent;
  }

  .tab-button:hover {
    background: #edf2f7;
  }

  .tab-button.active {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    box-shadow: 0 2px 4px rgba(102, 126, 234, 0.3);
  }

  .scenario-selector {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .scenario-selector label {
    color: #4a5568;
    font-weight: 500;
    font-size: 0.875rem;
  }

  .scenario-selector select {
    padding: 0.5rem 1rem;
    border: 2px solid #e2e8f0;
    border-radius: 6px;
    background: white;
    color: #2d3748;
    font-size: 0.875rem;
    cursor: pointer;
    min-width: 250px;
  }

  .scenario-selector select:focus {
    outline: none;
    border-color: #4299e1;
  }

  .command-tabs {
    display: flex;
    gap: 0.5rem;
    padding: 1rem 1.5rem;
    background: white;
    border-bottom: 2px solid #e2e8f0;
  }

  .command-tab-button {
    padding: 0.5rem 1.25rem;
    border: none;
    background: #f8fafc;
    color: #4a5568;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.2s;
    border: 2px solid #e2e8f0;
  }

  .command-tab-button:hover {
    background: #edf2f7;
    border-color: #cbd5e0;
  }

  .command-tab-button.active {
    background: #4299e1;
    color: white;
    border-color: #4299e1;
  }

  .result-content {
    margin: 0;
    border-radius: 0;
    box-shadow: none;
    border: none;
  }

  .result-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 1.5rem;
    padding-bottom: 1rem;
    border-bottom: 2px solid #e2e8f0;
  }

  .result-header h3 {
    margin: 0 0 0.5rem 0;
    color: #2d3748;
  }

  .result-meta-info {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    margin: 0;
  }

  .version-badge {
    background: #805ad5;
    color: white;
    padding: 0.25rem 0.75rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
  }

  .command-badge {
    background: #4299e1;
    color: white;
    padding: 0.25rem 0.75rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: bold;
  }

  .view-details-btn {
    color: #4299e1;
    text-decoration: none;
    font-weight: 500;
    padding: 0.5rem 1rem;
    border: 2px solid #4299e1;
    border-radius: 6px;
    transition: all 0.2s;
  }

  .view-details-btn:hover {
    background: #4299e1;
    color: white;
  }

  .analysis-summary {
    color: #718096;
    font-size: 0.875rem;
    margin-bottom: 1rem;
  }
</style>

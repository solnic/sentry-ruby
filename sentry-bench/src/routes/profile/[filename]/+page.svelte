<script>
  import { onMount } from 'svelte';
  import { page } from '$app/stores';

  let loading = true;
  let error = null;
  let firefoxUrl = '';

  onMount(async () => {
    try {
      const filename = $page.params.filename;
      
      // Get the profile data from our API
      const response = await fetch(`/profile/${encodeURIComponent(filename)}`);
      
      if (!response.ok) {
        throw new Error('Failed to load profile');
      }

      const profileData = await response.json();

      // Create a data URL with the profile
      const profileJson = JSON.stringify(profileData);
      const blob = new Blob([profileJson], { type: 'application/json' });
      const dataUrl = URL.createObjectURL(blob);

      // Construct Firefox Profiler URL
      // The Firefox Profiler can load profiles from URLs
      firefoxUrl = `https://profiler.firefox.com/from-url/${encodeURIComponent(window.location.origin + '/profile/' + encodeURIComponent(filename))}`;

      // Automatically redirect after a short delay
      setTimeout(() => {
        window.location.href = firefoxUrl;
      }, 2000);

      loading = false;
    } catch (e) {
      error = e.message;
      loading = false;
    }
  });
</script>

<svelte:head>
  <title>Opening Firefox Profiler...</title>
</svelte:head>

<div class="container">
  {#if loading}
    <div class="loading">
      <div class="spinner"></div>
      <h2>Loading profile...</h2>
      <p>Preparing to open in Firefox Profiler</p>
    </div>
  {:else if error}
    <div class="error">
      <h2>❌ Error</h2>
      <p>{error}</p>
      <a href="/" class="back-btn">← Back to Dashboard</a>
    </div>
  {:else}
    <div class="redirect">
      <h2>🔥 Opening Firefox Profiler</h2>
      <p>You will be redirected automatically...</p>
      <a href={firefoxUrl} class="profiler-link">
        Click here if you're not redirected
      </a>
      <a href="/" class="back-btn">← Back to Dashboard</a>
    </div>
  {/if}
</div>

<style>
  .container {
    max-width: 600px;
    margin: 4rem auto;
    padding: 2rem;
    text-align: center;
  }

  .loading, .error, .redirect {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 3rem 2rem;
  }

  .spinner {
    width: 50px;
    height: 50px;
    margin: 0 auto 1rem;
    border: 4px solid #e5e7eb;
    border-top-color: #f97316;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  h2 {
    margin: 0 0 1rem 0;
    color: #1f2937;
  }

  p {
    margin: 0 0 1.5rem 0;
    color: #6b7280;
  }

  .profiler-link {
    display: inline-block;
    background: #f97316;
    color: white;
    padding: 0.75rem 1.5rem;
    border-radius: 6px;
    text-decoration: none;
    font-weight: 500;
    margin-bottom: 1rem;
    transition: background 0.2s;
  }

  .profiler-link:hover {
    background: #ea580c;
  }

  .back-btn {
    display: inline-block;
    color: #6b7280;
    text-decoration: none;
    margin-top: 1rem;
    transition: color 0.2s;
  }

  .back-btn:hover {
    color: #1f2937;
  }

  .error {
    border-left: 4px solid #dc2626;
  }
</style>


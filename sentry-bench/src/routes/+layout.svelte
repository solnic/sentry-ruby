<script>
  import './app.css';
</script>

<div class="app">
  <header>
    <h1>Sentry Bench Dashboard</h1>
    <nav>
      <a href="/">Dashboard</a>
      <a href="/compare">Compare Results</a>
    </nav>
  </header>

  <main>
    <slot />
  </main>
</div>

<style>
  .app {
    min-height: 100vh;
    background: #f8fafc;
  }

  header {
    background: #1a202c;
    color: white;
    padding: 1rem 2rem;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }

  header h1 {
    margin: 0 0 1rem 0;
    font-size: 1.5rem;
  }

  nav a {
    color: #cbd5e0;
    text-decoration: none;
    margin-right: 1rem;
    padding: 0.5rem 1rem;
    border-radius: 4px;
    transition: background-color 0.2s;
  }

  nav a:hover {
    background: #2d3748;
    color: white;
  }

  main {
    padding: 2rem;
    max-width: 1200px;
    margin: 0 auto;
  }
</style>
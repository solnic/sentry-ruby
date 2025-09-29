<script>
  import { onMount } from 'svelte';
  import { Chart, registerables } from 'chart.js';

  export let results = [];

  let chartCanvas;
  let chart;

  Chart.register(...registerables);

  onMount(() => {
    if (results.length === 2) {
      createChart();
    }
  });

  $: if (results.length === 2 && chartCanvas) {
    createChart();
  }

  function createChart() {
    if (chart) {
      chart.destroy();
    }

    const ctx = chartCanvas.getContext('2d');
    const result1 = results[0];
    const result2 = results[1];

    chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Average Execution Time (ms)', 'Peak Memory (MB)', 'User CPU (%)', 'System CPU (%)'],
        datasets: [
          {
            label: `${result1.meta.test.name} (${result1.meta.sdk.name})`,
            data: [
              result1.metrics.executionTime.averageMs,
              result1.metrics.memoryUsage.peakMb,
              result1.metrics.cpuUsage.userPercent,
              result1.metrics.cpuUsage.systemPercent
            ],
            backgroundColor: 'rgba(66, 153, 225, 0.8)',
            borderColor: 'rgba(66, 153, 225, 1)',
            borderWidth: 1
          },
          {
            label: `${result2.meta.test.name} (${result2.meta.sdk.name})`,
            data: [
              result2.metrics.executionTime.averageMs,
              result2.metrics.memoryUsage.peakMb,
              result2.metrics.cpuUsage.userPercent,
              result2.metrics.cpuUsage.systemPercent
            ],
            backgroundColor: 'rgba(72, 187, 120, 0.8)',
            borderColor: 'rgba(72, 187, 120, 1)',
            borderWidth: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: 'Performance Metrics Comparison',
            font: {
              size: 16,
              weight: 'bold'
            }
          },
          legend: {
            position: 'bottom',
            labels: {
              padding: 20,
              usePointStyle: true
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Value'
            }
          },
          x: {
            title: {
              display: true,
              text: 'Metrics'
            }
          }
        },
        interaction: {
          intersect: false,
          mode: 'index'
        }
      }
    });
  }
</script>

{#if results.length === 2}
  <div class="chart-container card">
    <canvas bind:this={chartCanvas} width="800" height="400"></canvas>
  </div>
{/if}

<style>
  .chart-container {
    padding: 1.5rem;
    height: 450px;
    border: 1px solid #e2e8f0;
  }
</style>
<script>
  export let title;
  export let value;
  export let unit = '';
  export let color = '#4299e1';
</script>

<div class="metric-card" style="border-left-color: {color}">
  <div class="metric-value">{value}{unit}</div>
  <div class="metric-label">{title}</div>
</div>
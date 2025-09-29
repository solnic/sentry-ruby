export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function formatMs(ms) {
  if (ms < 1000) {
    return ms.toFixed(1) + 'ms';
  }
  return (ms / 1000).toFixed(2) + 's';
}

export function formatPercent(percent) {
  return percent.toFixed(1) + '%';
}

export function calculatePercentageDifference(value1, value2) {
  if (value1 === 0) return value2 === 0 ? 0 : 100;
  return ((value2 - value1) / value1) * 100;
}
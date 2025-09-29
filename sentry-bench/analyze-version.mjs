#!/usr/bin/env node
import { AnalyzeCommand } from './dist/cli/commands/analyze.js';

const version = process.argv[2] || '5.16.1';
const sdkName = process.argv[3] || 'Unknown SDK';
const outputDir = `./tmp/results/version_${version.replace(/[^a-zA-Z0-9]/g, '_')}`;

console.log(`Analyzing profiles for version ${version}...`);
console.log(`SDK: ${sdkName}`);
console.log(`Output directory: ${outputDir}`);

const analyzeCommand = new AnalyzeCommand();

try {
  await analyzeCommand.execute({
    outputDir,
    format: 'json',
    pattern: '*.{json,json.gz}',
    sdkName: sdkName,
    sdkVersion: version
  });
  console.log('✅ Analysis completed!');
} catch (error) {
  console.error('❌ Analysis failed:', error.message);
  process.exit(1);
}


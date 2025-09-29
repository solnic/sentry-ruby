import { FirefoxProfileAnalyzer } from './src/core/firefox-profile-analyzer.js';
import * as fs from 'fs';

const profilePath = process.argv[2];
if (!profilePath) {
  console.error('Usage: npx tsx test-analyzer.ts <profile-path>');
  process.exit(1);
}

console.log('Loading profile from:', profilePath);
const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

console.log('Analyzing profile...');
const analyzer = new FirefoxProfileAnalyzer();
const result = analyzer.analyzeProfile(profile);

console.log('✅ Analysis completed successfully!');
console.log('\nGC Stats:');
console.log(JSON.stringify(result.garbageCollection, null, 2));
console.log('\nTop 10 Functions:');
console.log(JSON.stringify(result.performanceHotspots.topFunctions.slice(0, 10), null, 2));


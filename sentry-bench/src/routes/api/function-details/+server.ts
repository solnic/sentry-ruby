import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { FirefoxProfileAnalyzer } from '../../../core/firefox-profile-analyzer.js';
import path from 'path';
import fs from 'fs-extra';

export const GET: RequestHandler = async ({ url }) => {
  const profilePath = url.searchParams.get('profile');
  const functionName = url.searchParams.get('function');

  if (!profilePath || !functionName) {
    return json({ error: 'Missing profile or function parameter' }, { status: 400 });
  }

  try {
    // Resolve the profile path relative to the workspace
    const workspacePath = process.cwd();
    const fullProfilePath = path.isAbsolute(profilePath)
      ? profilePath
      : path.join(workspacePath, profilePath);

    console.log('Looking for profile at:', fullProfilePath);
    console.log('Profile path param:', profilePath);
    console.log('Function name:', functionName);

    if (!await fs.pathExists(fullProfilePath)) {
      return json({
        error: 'Profile file not found',
        details: {
          profilePath,
          fullProfilePath,
          workspacePath
        }
      }, { status: 404 });
    }

    const analyzer = new FirefoxProfileAnalyzer();
    const breakdown = await analyzer.getLineLevelBreakdown(fullProfilePath, functionName);

    if (!breakdown) {
      return json({ error: 'Function not found in profile' }, { status: 404 });
    }

    return json(breakdown);
  } catch (error) {
    console.error('Error getting function details:', error);
    return json({ error: 'Failed to analyze function' }, { status: 500 });
  }
};


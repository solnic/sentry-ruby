import '@sveltejs/kit';
import fs from 'fs';
import path from 'path';

const WORKSPACE = process.env.WORKSPACE || process.cwd();
const RESULTS_DIR = path.join(WORKSPACE, "results");
function findFirefoxProfile(dir, filename) {
  if (!fs.existsSync(dir)) {
    return null;
  }
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = fs.statSync(itemPath);
    if (stats.isDirectory()) {
      const found = findFirefoxProfile(itemPath, filename);
      if (found) return found;
    } else if (item === filename) {
      return itemPath;
    }
  }
  return null;
}
async function GET({ params }) {
  try {
    const filename = decodeURIComponent(params.filename);
    console.log(`[API] Looking for Firefox profile: ${filename}`);
    console.log(`[API] Searching in: ${RESULTS_DIR}`);
    const profilePath = findFirefoxProfile(RESULTS_DIR, filename);
    if (!profilePath) {
      console.error(`[API] Profile not found: ${filename}`);
      return new Response("Profile not found", { status: 404 });
    }
    console.log(`[API] Found profile at: ${profilePath}`);
    const profileData = fs.readFileSync(profilePath, "utf8");
    const profile = JSON.parse(profileData);
    return new Response(JSON.stringify(profile), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Access-Control-Allow-Origin": "*"
      }
    });
  } catch (error) {
    console.error("[API] Error serving Firefox profile:", error);
    return new Response("Error loading profile", { status: 500 });
  }
}

export { GET };
//# sourceMappingURL=_server-DKORwNEp.js.map

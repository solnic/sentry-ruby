import { simpleGit, SimpleGit } from 'simple-git';
import fs from 'fs-extra';
import * as path from 'path';
import chalk from 'chalk';

export class GitManager {
  private git: SimpleGit;
  private workspaceDir: string;

  constructor(workspaceDir: string = './tmp/sdks') {
    this.workspaceDir = workspaceDir;
    this.git = simpleGit();
  }

  async ensureWorkspace(): Promise<void> {
    await fs.ensureDir(this.workspaceDir);
  }

  async cloneOrUpdateSDK(repoUrl: string, version?: string): Promise<string> {
    await this.ensureWorkspace();

    const repoName = this.extractRepoName(repoUrl);
    const sdkPath = path.join(this.workspaceDir, repoName);

    console.log(chalk.yellow(`📦 Preparing SDK: ${repoName}`));

    if (await fs.pathExists(sdkPath)) {
      console.log(chalk.blue(`  → Updating existing repository...`));
      const sdkGit = simpleGit(sdkPath);
      await sdkGit.fetch();
    } else {
      console.log(chalk.blue(`  → Cloning repository...`));
      await this.git.clone(repoUrl, sdkPath);
    }

    // Switch to specified version or main branch
    const sdkGit = simpleGit(sdkPath);
    const targetRef = version || 'main';

    try {
      console.log(chalk.blue(`  → Switching to ${targetRef}...`));
      await sdkGit.checkout(targetRef);
      // Only try to pull if it's a branch, not a tag
      if (!version || version === 'main' || version === 'master') {
        await sdkGit.pull('origin', targetRef);
      }
    } catch (error) {
      console.log(chalk.yellow(`  → Could not pull ${targetRef}, using existing checkout`));
    }

    const currentRef = await sdkGit.revparse(['--short', 'HEAD']);
    console.log(chalk.green(`  ✓ SDK ready at commit: ${currentRef}`));

    return sdkPath;
  }

  async getSDKVersion(sdkPath: string): Promise<string> {
    const sdkGit = simpleGit(sdkPath);
    try {
      // First, try to get the current branch/tag name
      try {
        const currentBranch = await sdkGit.revparse(['--abbrev-ref', 'HEAD']);
        // If we're not in detached HEAD state and it's not 'HEAD', use the branch name
        if (currentBranch && currentBranch !== 'HEAD') {
          return currentBranch;
        }
      } catch {
        // Continue to tag detection
      }

      // Try to get current tag that points to HEAD
      const tags = await sdkGit.tags(['--points-at', 'HEAD']);
      if (tags.latest) {
        return tags.latest;
      }

      // Try to get any tag that contains the current commit
      try {
        const containingTags = await sdkGit.tag(['--contains', 'HEAD']);
        if (containingTags) {
          const tagList = containingTags.split('\n').filter(t => t.trim());
          if (tagList.length > 0) {
            return tagList[0].trim();
          }
        }
      } catch {
        // Continue to commit hash fallback
      }

      // Fall back to commit hash
      return await sdkGit.revparse(['--short', 'HEAD']);
    } catch {
      return 'unknown';
    }
  }

  private extractRepoName(repoUrl: string): string {
    const match = repoUrl.match(/\/([^\/]+?)(?:\.git)?$/);
    return match ? match[1] : 'unknown-repo';
  }
}

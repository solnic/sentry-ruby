import { join, resolve, dirname } from 'path';
import chalk from 'chalk';
import { spawn } from 'child_process';
import fs from 'fs-extra';

export class ServeCommand {
  private workspace: string = './';
  private resolvedWorkspace: string = './';

  async execute(options: { port?: number; workspace?: string }) {
    const port = options.port || 3000;
    this.workspace = options.workspace || './';

    // Resolve workspace path properly
    this.resolvedWorkspace = this.workspace.startsWith('/')
      ? this.workspace
      : join(process.cwd(), this.workspace);

    const resultsPath = join(this.resolvedWorkspace, 'results');

    console.log(chalk.blue('🌐 Starting Sentry Bench dashboard...'));
    console.log(chalk.gray(`Workspace: ${this.workspace}`));
    console.log(chalk.gray(`Resolved workspace: ${this.resolvedWorkspace}`));
    console.log(chalk.gray(`Results directory: ${resultsPath}`));
    console.log(chalk.gray(`Dashboard will be available at: http://localhost:${port}`));
    console.log(chalk.gray(`API endpoint: http://localhost:${port}/api/results`));

    // Find the sentry-bench directory (where build output is)
    const sentryBenchDir = resolve(__dirname, '../../..');
    const buildDir = join(sentryBenchDir, 'build');

    // Check if build exists
    if (!await fs.pathExists(buildDir)) {
      console.log(chalk.red('❌ Build directory not found. Running build first...'));
      console.log(chalk.gray(`Looking for: ${buildDir}`));

      // Run build
      const buildProcess = spawn('npm', ['run', 'build'], {
        cwd: sentryBenchDir,
        stdio: 'inherit',
        shell: true
      });

      await new Promise((resolve, reject) => {
        buildProcess.on('close', (code) => {
          if (code === 0) {
            resolve(null);
          } else {
            reject(new Error(`Build failed with code ${code}`));
          }
        });
      });
    }

    // Set environment variables for the SvelteKit server
    process.env.WORKSPACE = this.resolvedWorkspace;
    process.env.PORT = port.toString();

    // Start the SvelteKit server
    console.log(chalk.green('✅ Starting SvelteKit server...'));

    const serverProcess = spawn('node', [join(buildDir, 'index.js')], {
      cwd: sentryBenchDir,
      stdio: 'inherit',
      shell: true,
      env: {
        ...process.env,
        WORKSPACE: this.resolvedWorkspace,
        PORT: port.toString()
      }
    });

    console.log(chalk.green('✅ Dashboard server running!'));
    console.log(chalk.blue(`→ Open http://localhost:${port} in your browser`));

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      console.log(chalk.yellow('\n🛑 Shutting down server...'));
      serverProcess.kill();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      console.log(chalk.yellow('\n🛑 Shutting down server...'));
      serverProcess.kill();
      process.exit(0);
    });

    // Wait for server process
    await new Promise((resolve) => {
      serverProcess.on('close', resolve);
    });
  }
}

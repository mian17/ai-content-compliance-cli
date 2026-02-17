import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { spawn } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const MEDIA_DIR = path.join(PROJECT_ROOT, 'media');
const TEST_DIR = '/tmp/cli-integration-tests';
const CLI_PATH = path.join(PROJECT_ROOT, 'dist/cli.js');

// Helper to run CLI and capture results
function runCLI(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const proc = spawn('node', [CLI_PATH, ...args], {
      cwd: PROJECT_ROOT,
      env: { ...process.env, OPENAI_API_KEY: 'test-key' },
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      resolve({ code: code ?? 0, stdout, stderr });
    });
  });
}

describe('integration: cli', () => {
  beforeAll(async () => {
    // Ensure the project is built
    const { spawnSync } = await import('child_process');
    const result = spawnSync('npm', ['run', 'build'], {
      cwd: PROJECT_ROOT,
      encoding: 'utf-8',
    });
    if (result.status !== 0) {
      throw new Error('Build failed: ' + result.stderr);
    }
  });

  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });

    // Set required environment variables
    process.env.OPENAI_API_KEY = 'test-api-key';
    process.env.AI_BASE_URL = 'https://api.example.com';
    process.env.AI_PRIMARY_MODEL = 'gpt-4';
    process.env.AI_FALLBACK_MODEL = 'gpt-3.5';
  });

  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  });

  describe('cli exit codes', () => {
    it('exits with code 1 when input is not provided', async () => {
      const configPath = path.join(TEST_DIR, 'config.json');
      await fs.writeFile(configPath, JSON.stringify({
        version: '1.0',
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: 'test-key',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
        analysis_prompt: 'Test',
        output_settings: { max_text_length: 500, include_clean_pages: false },
      }));

      const result = await runCLI(['-c', configPath]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('input is required');
    });

    it('exits with code 1 when config is not provided', async () => {
      const testPdf = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');

      const result = await runCLI(['-i', testPdf]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('config is required');
    });

    it('exits with code 3 when input file does not exist', async () => {
      const configPath = path.join(TEST_DIR, 'config.json');
      await fs.writeFile(configPath, JSON.stringify({
        version: '1.0',
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: 'test-key',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
        analysis_prompt: 'Test',
        output_settings: { max_text_length: 500, include_clean_pages: false },
      }));

      const result = await runCLI(['-i', '/nonexistent/file.pdf', '-c', configPath]);
      expect(result.code).toBe(3);
    });
  });

  describe('cli output', () => {
    it('shows help text with --help flag', async () => {
      const result = await runCLI(['--help']);
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('ai-censor');
      expect(result.stdout).toContain('--input');
      expect(result.stdout).toContain('--config');
      expect(result.stdout).toContain('--output');
      expect(result.stdout).toContain('--verbose');
    });

    it('shows version with --version flag', async () => {
      const result = await runCLI(['--version']);
      expect(result.code).toBe(0);
      // Check that version appears somewhere in output (may include dotenv debug)
      expect(result.stdout).toMatch(/\d+\.\d+\.\d+/);
    });
  });
}, 30000); // Increase timeout to 30 seconds for CLI tests

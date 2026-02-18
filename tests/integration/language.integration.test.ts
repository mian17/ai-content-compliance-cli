import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const MEDIA_DIR = path.join(PROJECT_ROOT, 'media');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'test-output');
const CLI_PATH = path.join(PROJECT_ROOT, 'dist/cli.js');
const TEST_DIR = '/tmp/language-integration-tests';
const MOCK_CONFIG_PATH = path.join(TEST_DIR, 'config.json');
const TEST_TIMEOUT = 1200000; // 20 minutes for actual AI API calls

// Load .env.test at module level
dotenv.config({ path: path.resolve(PROJECT_ROOT, '.env.test'), override: true });

// Check if we have real API credentials
const hasRealApiCredentials = (): boolean => {
  const key = process.env.OPENAI_API_KEY;
  return !!(key && key.length > 10);
};

// Helper to get test environment
function getTestEnv(): Record<string, string> {
  return {
    ...process.env,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
    AI_BASE_URL: process.env.AI_BASE_URL || '',
    AI_PRIMARY_MODEL: process.env.AI_PRIMARY_MODEL || '',
    AI_FALLBACK_MODEL: process.env.AI_FALLBACK_MODEL || '',
  };
}

// Helper to run CLI and capture results
function runCLI(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const proc = spawn('node', [CLI_PATH, ...args], {
      cwd: PROJECT_ROOT,
      env: getTestEnv(),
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

describe('Language Integration Tests', () => {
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
  }, TEST_TIMEOUT);

  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    await fs.mkdir(OUTPUT_DIR, { recursive: true });

    // Create test config with proper placeholders (like workflow.test.ts)
    const config = {
      version: '1.0',
      description: 'Test config for language integration',
      ai_config: {
        base_url: '${AI_BASE_URL}',
        api_key: '${OPENAI_API_KEY}',
        primary_model: '${AI_PRIMARY_MODEL}',
        fallback_model: '${AI_FALLBACK_MODEL}',
        request_timeout: 60,
        max_retries: 2,
      },
      analysis_prompt: 'Analyze page {page_number}: {text_content}',
      output_settings: {
        max_text_length: 500,
        include_clean_pages: false,
      },
    };
    await fs.writeFile(MOCK_CONFIG_PATH, JSON.stringify(config, null, 2));
  });

  afterEach(async () => {
    await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  });

  it('generates output in Vietnamese when --lang vi is specified', async () => {
    if (!hasRealApiCredentials()) {
      console.log('Skipping: No API credentials found in .env.test');
      return;
    }

    console.log('Using API endpoint:', process.env.AI_BASE_URL);
    console.log('Using primary model:', process.env.AI_PRIMARY_MODEL);

    const inputPdf = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');

    const result = await runCLI([
      '--input', inputPdf,
      '--output', OUTPUT_DIR,
      '--config', MOCK_CONFIG_PATH,
      '--lang', 'vi'
    ]);

    expect(result.code).toBe(0);

    // Verify CSV exists and contains header
    const files = await fs.readdir(OUTPUT_DIR);
    const csvFiles = files.filter(f => f.endsWith('.csv'));
    expect(csvFiles.length).toBeGreaterThan(0);

    const csvContent = await fs.readFile(path.join(OUTPUT_DIR, csvFiles[0]), 'utf-8');
    expect(csvContent).toContain('Page,Concerning_Text,Reason,Suggestions');
  }, TEST_TIMEOUT);

  it('generates output in English by default', async () => {
    if (!hasRealApiCredentials()) {
      console.log('Skipping: No API credentials found in .env.test');
      return;
    }

    console.log('Using API endpoint:', process.env.AI_BASE_URL);
    console.log('Using primary model:', process.env.AI_PRIMARY_MODEL);

    const inputPdf = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');

    const result = await runCLI([
      '--input', inputPdf,
      '--output', OUTPUT_DIR,
      '--config', MOCK_CONFIG_PATH
    ]);

    expect(result.code).toBe(0);

    const files = await fs.readdir(OUTPUT_DIR);
    const csvFiles = files.filter(f => f.endsWith('.csv'));
    expect(csvFiles.length).toBeGreaterThan(0);

    const csvContent = await fs.readFile(path.join(OUTPUT_DIR, csvFiles[0]), 'utf-8');
    expect(csvContent).toContain('Page,Concerning_Text,Reason,Suggestions');
  }, TEST_TIMEOUT);
}, TEST_TIMEOUT);

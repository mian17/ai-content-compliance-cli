import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { analyzeDocument } from '../../src/index.js';
import type { CLIOptions } from '../../src/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const MEDIA_DIR = path.join(PROJECT_ROOT, 'media');
const TEST_DIR = '/tmp/integration-tests';
const MOCK_PDF_DIR = path.join(TEST_DIR, 'pdfs');
const MOCK_OUTPUT_DIR = path.join(TEST_DIR, 'output');
const MOCK_CONFIG_PATH = path.join(TEST_DIR, 'config.json');

// Load .env.test at module initialization
dotenv.config({ path: path.resolve(PROJECT_ROOT, '.env.test'), override: true });

// Check if we have real API credentials for integration tests
const hasRealApiCredentials = (): boolean => {
  const key = process.env.OPENAI_API_KEY;
  return !!(key && key.length > 10);
};

describe('integration: workflow', () => {
  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    await fs.mkdir(MOCK_PDF_DIR, { recursive: true });
    await fs.mkdir(MOCK_OUTPUT_DIR, { recursive: true });

    // Create test config
    const config = {
      version: '1.0',
      description: 'Test config',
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
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  });

  describe('analyzeDocument', () => {
    it('throws error for non-existent input file', async () => {
      const options: CLIOptions = {
        input: '/nonexistent/file.pdf',
        config: MOCK_CONFIG_PATH,
        output: MOCK_OUTPUT_DIR,
        verbose: false,
      };

      await expect(analyzeDocument(options)).rejects.toThrow();
    });

    it('throws error for non-existent config file', async () => {
      const testPdfPath = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');

      const options: CLIOptions = {
        input: testPdfPath,
        config: '/nonexistent/config.json',
        output: MOCK_OUTPUT_DIR,
        verbose: false,
      };

      await expect(analyzeDocument(options)).rejects.toThrow();
    });

    it('throws error when input is not a PDF', async () => {
      const textFile = path.join(TEST_DIR, 'not-a-pdf.txt');
      await fs.writeFile(textFile, 'This is not a PDF');

      const options: CLIOptions = {
        input: textFile,
        config: MOCK_CONFIG_PATH,
        output: MOCK_OUTPUT_DIR,
        verbose: false,
      };

      await expect(analyzeDocument(options)).rejects.toThrow('Input must be a PDF');
    });

    it('processes a single PDF file with real API calls', async () => {
      if (!hasRealApiCredentials()) {
        console.log('Skipping: No API credentials found in .env.test');
        console.log('Set OPENAI_API_KEY in .env.test to run this test');
        return;
      }

      console.log('Using API endpoint:', process.env.AI_BASE_URL);
      console.log('Using primary model:', process.env.AI_PRIMARY_MODEL);

      const testPdfPath = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');

      const options: CLIOptions = {
        input: testPdfPath,
        config: MOCK_CONFIG_PATH,
        output: MOCK_OUTPUT_DIR,
        verbose: false,
      };

      await analyzeDocument(options);

      const outputFiles = await fs.readdir(MOCK_OUTPUT_DIR);
      expect(outputFiles.length).toBeGreaterThan(0);
      expect(outputFiles[0]).toMatch(/\d+_Neutral Economic Systems Research Document_analysis\.csv/);
    }, 1200000); // 20 minutes for 20-page PDF with custom endpoint

    it('creates output directory if it does not exist', async () => {
      if (!hasRealApiCredentials()) {
        console.log('Skipping: No API credentials found in .env.test');
        return;
      }

      const testPdfPath = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');
      const nonExistentOutput = path.join(TEST_DIR, 'new-output-dir');

      const options: CLIOptions = {
        input: testPdfPath,
        config: MOCK_CONFIG_PATH,
        output: nonExistentOutput,
        verbose: false,
      };

      await analyzeDocument(options);

      const stats = await fs.stat(nonExistentOutput);
      expect(stats.isDirectory()).toBe(true);
    }, 1200000);

    it('continues processing when individual file fails', async () => {
      if (!hasRealApiCredentials()) {
        console.log('Skipping: No API credentials found in .env.test');
        return;
      }

      const validPdf = path.join(MEDIA_DIR, 'Neutral Economic Systems Research Document.pdf');
      await fs.copyFile(validPdf, path.join(MOCK_PDF_DIR, 'valid.pdf'));
      await fs.writeFile(path.join(MOCK_PDF_DIR, 'corrupted.pdf'), Buffer.from('corrupted data'));

      const options: CLIOptions = {
        input: MOCK_PDF_DIR,
        config: MOCK_CONFIG_PATH,
        output: MOCK_OUTPUT_DIR,
        verbose: false,
      };

      await analyzeDocument(options);

      const outputFiles = await fs.readdir(MOCK_OUTPUT_DIR);
      expect(outputFiles.length).toBeGreaterThan(0);
    }, 1200000); // 20 minutes for processing valid + corrupted file
  });
}, 1200000); // 20 minutes suite timeout

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import { loadConfig } from '../src/config.js';
import type { Config } from '../src/types.js';

const TEST_DIR = '/tmp/test-configs';

describe('config loader', () => {
  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    // Clear any env var
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
    delete process.env.OPENAI_API_KEY;
  });

  describe('loadConfig', () => {
    it('loads valid config file', async () => {
      const configPath = path.join(TEST_DIR, 'valid-config.json');
      const config = {
        version: '1.0',
        description: 'Test config',
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
          request_timeout: 60,
          max_retries: 2,
        },
        analysis_prompt: 'Analyze this',
        output_settings: {
          max_text_length: 500,
          include_clean_pages: false,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config, null, 2));
      process.env.OPENAI_API_KEY = 'test-api-key-123';

      const result = await loadConfig(configPath);

      expect(result.ai_config.api_key).toBe('test-api-key-123');
      expect(result.ai_config.base_url).toBe('https://api.example.com');
      expect(result.output_settings.include_clean_pages).toBe(false);
    });

    it('throws error when file does not exist', async () => {
      const configPath = path.join(TEST_DIR, 'nonexistent.json');

      await expect(loadConfig(configPath)).rejects.toThrow();
    });

    it('throws error when API key is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-api-key.json');
      const config = {
        ai_config: {
          api_key: '${OPENAI_API_KEY}',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));

      await expect(loadConfig(configPath)).rejects.toThrow('API key is required');
    });

    it('substitutes multiple environment variables', async () => {
      const configPath = path.join(TEST_DIR, 'multi-env.json');
      const config = {
        ai_config: {
          api_key: '${TEST_KEY}',
          base_url: '${TEST_URL}',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.TEST_KEY = 'my-key';
      process.env.TEST_URL = 'https://test.com';

      const result = await loadConfig(configPath);

      expect(result.ai_config.api_key).toBe('my-key');
      expect(result.ai_config.base_url).toBe('https://test.com');

      delete process.env.TEST_KEY;
      delete process.env.TEST_URL;
    });

    it('handles empty environment variable substitution', async () => {
      const configPath = path.join(TEST_DIR, 'empty-env.json');
      const config = {
        ai_config: {
          api_key: '${MISSING_VAR}',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      // MISSING_VAR is not set, so it becomes empty string

      await expect(loadConfig(configPath)).rejects.toThrow('API key is required');
    });
  });
});

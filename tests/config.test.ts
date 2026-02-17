import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import { loadConfig } from '../src/config.js';
import type { Config } from '../src/types.js';

const TEST_DIR = '/tmp/test-configs';

describe('config loader', () => {
  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    // Clear env vars
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_PRIMARY_MODEL;
    delete process.env.AI_FALLBACK_MODEL;
    delete process.env.AI_REQUEST_TIMEOUT;
    delete process.env.AI_MAX_RETRIES;
  });

  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_PRIMARY_MODEL;
    delete process.env.AI_FALLBACK_MODEL;
    delete process.env.AI_REQUEST_TIMEOUT;
    delete process.env.AI_MAX_RETRIES;
  });

  describe('loadConfig', () => {
    it('loads valid config file', async () => {
      const configPath = path.join(TEST_DIR, 'valid-config.json');
      const config = {
        version: '1.0',
        description: 'Test config',
        ai_config: {
          base_url: '', // Will be overridden by env
          api_key: '${OPENAI_API_KEY}',
          primary_model: '', // Will be overridden by env
          fallback_model: '', // Will be overridden by env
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
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';

      const result = await loadConfig(configPath);

      expect(result.ai_config.api_key).toBe('test-api-key-123');
      expect(result.ai_config.base_url).toBe('https://api.example.com');
      expect(result.ai_config.primary_model).toBe('gpt-4');
      expect(result.ai_config.fallback_model).toBe('gpt-3.5');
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
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';

      await expect(loadConfig(configPath)).rejects.toThrow('API key is required');
    });

    it('throws error when base_url is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-base-url.json');
      const config = {
        ai_config: {
          base_url: '',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      // AI_BASE_URL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Base URL is required');
    });

    it('throws error when primary_model is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-primary-model.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: '',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      // AI_PRIMARY_MODEL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Primary model is required');
    });

    it('throws error when fallback_model is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-fallback-model.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: '',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      // AI_FALLBACK_MODEL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Fallback model is required');
    });

    it('uses config file values when env vars are not set', async () => {
      const configPath = path.join(TEST_DIR, 'config-values.json');
      const config = {
        ai_config: {
          base_url: 'https://config-file-url.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'config-primary',
          fallback_model: 'config-fallback',
          request_timeout: 30,
          max_retries: 3,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      // No AI_* env vars set

      const result = await loadConfig(configPath);

      expect(result.ai_config.base_url).toBe('https://config-file-url.com');
      expect(result.ai_config.primary_model).toBe('config-primary');
      expect(result.ai_config.fallback_model).toBe('config-fallback');
      expect(result.ai_config.request_timeout).toBe(30);
      expect(result.ai_config.max_retries).toBe(3);
    });

    it('overrides config file values with environment variables', async () => {
      const configPath = path.join(TEST_DIR, 'override.json');
      const config = {
        ai_config: {
          base_url: 'https://config-url.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'config-primary',
          fallback_model: 'config-fallback',
          request_timeout: 30,
          max_retries: 3,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://env-url.com';
      process.env.AI_PRIMARY_MODEL = 'env-primary';
      process.env.AI_FALLBACK_MODEL = 'env-fallback';
      process.env.AI_REQUEST_TIMEOUT = '120';
      process.env.AI_MAX_RETRIES = '5';

      const result = await loadConfig(configPath);

      expect(result.ai_config.base_url).toBe('https://env-url.com');
      expect(result.ai_config.primary_model).toBe('env-primary');
      expect(result.ai_config.fallback_model).toBe('env-fallback');
      expect(result.ai_config.request_timeout).toBe(120);
      expect(result.ai_config.max_retries).toBe(5);
    });

    it('parses numeric env vars correctly', async () => {
      const configPath = path.join(TEST_DIR, 'numeric.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
          request_timeout: 60,
          max_retries: 2,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';
      process.env.AI_REQUEST_TIMEOUT = '90';
      process.env.AI_MAX_RETRIES = '4';

      const result = await loadConfig(configPath);

      expect(result.ai_config.request_timeout).toBe(90);
      expect(result.ai_config.max_retries).toBe(4);
      expect(typeof result.ai_config.request_timeout).toBe('number');
      expect(typeof result.ai_config.max_retries).toBe('number');
    });
  });
});

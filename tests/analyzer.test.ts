import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AIAnalyzer } from '../src/analyzer.js';
import type { Config, AnalysisResult } from '../src/types.js';

// Mock OpenAI
vi.mock('openai', () => {
  return {
    default: class MockOpenAI {
      chat = {
        completions: {
          parse: vi.fn(),
        },
      };

      constructor() {}
    },
  };
});

vi.mock('openai/helpers/zod', () => ({
  zodResponseFormat: vi.fn(() => ({ type: 'json_object' })),
}));

describe('AI analyzer', () => {
  let mockConfig: Config;

  beforeEach(() => {
    // Set required environment variables
    process.env.AI_BASE_URL = 'https://api.example.com';
    process.env.AI_PRIMARY_MODEL = 'primary-model';
    process.env.AI_FALLBACK_MODEL = 'fallback-model';

    mockConfig = {
      ai_config: {
        base_url: 'https://api.example.com',
        api_key: 'test-key',
        primary_model: 'primary-model',
        fallback_model: 'fallback-model',
        request_timeout: 60,
        max_retries: 2,
      },
      analysis_prompt: 'Analyze page {page_number}: {text_content}',
      output_settings: {
        max_text_length: 500,
        include_clean_pages: false,
      },
    };
  });

  afterEach(() => {
    // Clean up env vars
    delete process.env.AI_BASE_URL;
    delete process.env.AI_PRIMARY_MODEL;
    delete process.env.AI_FALLBACK_MODEL;
  });

  describe('AIAnalyzer', () => {
    it('creates analyzer with config', () => {
      const analyzer = new AIAnalyzer(mockConfig);
      expect(analyzer).toBeDefined();
    });

    it('analyzes page and returns result when violation found', async () => {
      const analyzer = new AIAnalyzer(mockConfig);

      // Mock the OpenAI response
      const mockResponse = {
        choices: [
          {
            message: {
              parsed: {
                found_violation: true,
                page: 1,
                concerning_text: 'Problematic content',
                reason: 'Violates policy',
                suggestion: 'Remove this',
              },
            },
          },
        ],
      };

      // Access the mocked client and set up mock
      const client = (analyzer as any).client;
      client.chat.completions.parse.mockResolvedValue(mockResponse);

      const result = await analyzer.analyzePage(1, 'Some text content');

      expect(result).not.toBeNull();
      expect(result?.page).toBe(1);
      expect(result?.concerning_text).toBe('Problematic content');
      expect(result?.reason).toBe('Violates policy');
    });

    it('returns null when no violation found', async () => {
      const analyzer = new AIAnalyzer(mockConfig);

      const mockResponse = {
        choices: [
          {
            message: {
              parsed: {
                found_violation: false,
                page: 1,
                concerning_text: 'No violation detected',
                reason: 'No violation detected',
                suggestion: 'No action needed',
              },
            },
          },
        ],
      };

      const client = (analyzer as any).client;
      client.chat.completions.parse.mockResolvedValue(mockResponse);

      const result = await analyzer.analyzePage(1, 'Clean text');

      expect(result).toBeNull();
    });

    it('retries on failure and falls back to secondary model', async () => {
      const analyzer = new AIAnalyzer(mockConfig);
      const client = (analyzer as any).client;

      // First 2 calls fail (retry count), then fallback succeeds
      client.chat.completions.parse
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          choices: [
            {
              message: {
                parsed: {
                  found_violation: true,
                  page: 1,
                  concerning_text: 'Found on fallback',
                  reason: 'Violation',
                  suggestion: 'Fix it',
                },
              },
            },
          ],
        });

      const result = await analyzer.analyzePage(1, 'Text');

      // Should have been called multiple times (2 retries + 1 fallback)
      expect(client.chat.completions.parse).toHaveBeenCalled();
      expect(result).not.toBeNull();
      expect(result?.concerning_text).toBe('Found on fallback');
    });

    it('throws error when all models fail', async () => {
      const analyzer = new AIAnalyzer(mockConfig);
      const client = (analyzer as any).client;

      // All calls fail
      client.chat.completions.parse.mockRejectedValue(new Error('API Error'));

      await expect(analyzer.analyzePage(1, 'Text')).rejects.toThrow();
    });
  });
});

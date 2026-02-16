import { describe, it, expect, vi, beforeEach } from 'vitest';
import { analyzeDocument } from '../src/index.js';
import type { CLIOptions } from '../src/types.js';

// Mock fs/promises
vi.mock('fs/promises', () => ({
  stat: vi.fn().mockResolvedValue({ isDirectory: () => false }),
  mkdir: vi.fn().mockResolvedValue(undefined),
  readdir: vi.fn().mockResolvedValue([]),
}));

vi.mock('../src/config.js', () => ({
  loadConfig: vi.fn().mockResolvedValue({
    ai_config: {
      base_url: 'https://api.example.com',
      api_key: 'test-key',
      primary_model: 'gpt-4',
      fallback_model: 'gpt-3.5',
      request_timeout: 60,
      max_retries: 2,
    },
    analysis_prompt: 'Analyze: {page_number} - {text_content}',
    output_settings: {
      max_text_length: 500,
      include_clean_pages: false,
    },
  }),
}));

vi.mock('../src/pdf-reader.js', () => ({
  extractPagesFromPDF: vi.fn().mockResolvedValue([
    { pageNumber: 1, text: 'Page 1 content' },
    { pageNumber: 2, text: 'Page 2 content' },
  ]),
  isPDF: vi.fn((path: string) => path.endsWith('.pdf')),
}));

vi.mock('../src/analyzer.js', () => ({
  AIAnalyzer: class MockAIAnalyzer {
    analyzePage = vi.fn().mockResolvedValue({
      page: 1,
      concerning_text: 'Violation found',
      reason: 'Policy violation',
      suggestion: 'Remove this',
    });
  },
}));

vi.mock('../src/csv-writer.js', () => ({
  writeCSV: vi.fn().mockResolvedValue(undefined),
  generateOutputPath: vi.fn((file: string, dir: string) => `${dir}/output.csv`),
}));

describe('analyzeDocument', () => {
  const mockOptions: CLIOptions = {
    input: './test.pdf',
    config: './config.json',
    verbose: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('processes a single PDF file', async () => {
    await analyzeDocument(mockOptions);
    // Should complete without error
    expect(true).toBe(true);
  });

  it('validates required options', async () => {
    await expect(analyzeDocument({ input: '', config: '' })).rejects.toThrow();
  });
});

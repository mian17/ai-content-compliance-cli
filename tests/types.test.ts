import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  AnalysisResponseSchema,
  SUPPORTED_LANGUAGES,
  type Config,
  type AIConfig,
  type OutputSettings,
  type AnalysisResult,
  type AnalysisResponse,
  type CLIOptions,
} from '../src/types.js';

describe('types', () => {
  describe('AnalysisResponseSchema', () => {
    it('validates a complete valid response', () => {
      const valid = {
        found_violation: true,
        page: 1,
        concerning_text: 'This is concerning content',
        reason: 'Violates policy',
        suggestion: 'Remove this text',
      };

      const result = AnalysisResponseSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('rejects missing required fields', () => {
      const invalid = {
        found_violation: true,
        page: 1,
      };

      const result = AnalysisResponseSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('rejects negative page numbers', () => {
      const invalid = {
        found_violation: true,
        page: -1,
        concerning_text: 'text',
        reason: 'reason',
        suggestion: 'suggestion',
      };

      const result = AnalysisResponseSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('rejects concerning_text over 300 characters', () => {
      const invalid = {
        found_violation: true,
        page: 1,
        concerning_text: 'a'.repeat(301),
        reason: 'reason',
        suggestion: 'suggestion',
      };

      const result = AnalysisResponseSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('accepts valid no-violation response', () => {
      const valid = {
        found_violation: false,
        page: 1,
        concerning_text: 'No violation detected',
        reason: 'No violation detected',
        suggestion: 'No action needed',
      };

      const result = AnalysisResponseSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });
  });

  describe('type definitions', () => {
    it('Config interface can be instantiated', () => {
      const config: Config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: 'test-key',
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

      expect(config.ai_config.base_url).toBe('https://api.example.com');
      expect(config.output_settings.include_clean_pages).toBe(false);
    });

    it('AnalysisResult interface can be instantiated', () => {
      const result: AnalysisResult = {
        page: 5,
        concerning_text: 'Problematic content',
        reason: 'Violates guidelines',
        suggestion: 'Edit this section',
      };

      expect(result.page).toBe(5);
      expect(result.concerning_text).toBe('Problematic content');
    });

    it('CLIOptions interface can be instantiated', () => {
      const options: CLIOptions = {
        input: './test.pdf',
        output: './output',
        config: './config.json',
        verbose: true,
      };

      expect(options.input).toBe('./test.pdf');
      expect(options.verbose).toBe(true);
    });
  });

  describe('language support', () => {
    it('SUPPORTED_LANGUAGES constant exists', () => {
      expect(SUPPORTED_LANGUAGES).toBeDefined();
      expect(Object.keys(SUPPORTED_LANGUAGES)).toContain('en');
      expect(Object.keys(SUPPORTED_LANGUAGES)).toContain('vi');
      expect(SUPPORTED_LANGUAGES.en).toBe('English');
      expect(SUPPORTED_LANGUAGES.vi).toBe('Vietnamese');
    });

    it('CLIOptions supports optional language field', () => {
      const optionsWithLang: CLIOptions = {
        input: './test.pdf',
        config: './config.json',
        language: 'en',
      };

      expect(optionsWithLang.language).toBe('en');
    });

    it('CLIOptions with Vietnamese language', () => {
      const optionsWithVi: CLIOptions = {
        input: './test.pdf',
        config: './config.json',
        language: 'vi',
      };

      expect(optionsWithVi.language).toBe('vi');
    });

    it('CLIOptions without language field is valid', () => {
      const optionsWithoutLang: CLIOptions = {
        input: './test.pdf',
        config: './config.json',
      };

      expect(optionsWithoutLang.language).toBeUndefined();
    });
  });
});

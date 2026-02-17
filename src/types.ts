import { z } from 'zod';

export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: 'English',
  vi: 'Vietnamese'
};

// Configuration types
export interface Config {
  ai_config: AIConfig;
  analysis_prompt: string;
  output_settings: OutputSettings;
}

export interface AIConfig {
  base_url: string;
  api_key: string;
  primary_model: string;
  fallback_model: string;
  request_timeout: number;
  max_retries: number;
}

export interface OutputSettings {
  max_text_length: number;
  include_clean_pages: boolean;
  max_concerning_text_length?: number; // Max length for AI response concerning_text (default: 300)
}

// Analysis result types
export interface AnalysisResult {
  page: number;
  concerning_text: string;
  reason: string;
  suggestion: string;
}

// Zod schema for AI structured output
export const AnalysisResponseSchema = z.object({
  found_violation: z.boolean(),
  page: z.number().int().positive(),
  concerning_text: z.string().max(300),
  reason: z.string(),
  suggestion: z.string()
});

export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;

// CLI options type
export interface CLIOptions {
  input: string;
  output?: string;
  config: string;
  verbose?: boolean;
  language?: string;
}

import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { Config, AnalysisResult } from './types.js';
import { AnalysisResponseSchema } from './types.js';

export class AIAnalyzer {
  private client: OpenAI;
  private config: Config;
  private language: string;

  constructor(config: Config, language?: string) {
    this.config = config;
    this.language = language || 'en';
    this.client = new OpenAI({
      baseURL: config.ai_config.base_url,
      apiKey: config.ai_config.api_key
    });
  }

  async analyzePage(pageNumber: number, text: string): Promise<AnalysisResult | null> {
    const languageName = this.getLanguageName(this.language);
    const languageInstruction = this.language !== 'en'
      ? `\n\nIMPORTANT LANGUAGE INSTRUCTION: You MUST respond and provide ALL content (including the 'reason' and 'suggestion' fields) in ${languageName}.`
      : '';

    const prompt = this.config.analysis_prompt
      .replace('{page_number}', String(pageNumber))
      .replace('{text_content}', text)
      + languageInstruction;

    let lastError: Error | null = null;
    let callSucceeded = false;

    // Try primary model first
    for (let attempt = 0; attempt < this.config.ai_config.max_retries; attempt++) {
      try {
        const result = await this.callModel(this.config.ai_config.primary_model, prompt);
        callSucceeded = true;
        return result; // result may be null (no violation) or object (violation found)
      } catch (error) {
        lastError = error as Error;
        if (attempt < this.config.ai_config.max_retries - 1) {
          await this.delay(1000);
        }
      }
    }

    // Only fallback if all retries failed (callSucceeded is false)
    if (!callSucceeded) {
      try {
        const result = await this.callModel(this.config.ai_config.fallback_model, prompt);
        return result;
      } catch (error) {
        console.error(`Fallback model also failed: ${(error as Error).message}`);
      }
    }

    throw lastError || new Error('All models failed');
  }

  private async callModel(model: string, prompt: string): Promise<AnalysisResult | null> {
    const maxLength = this.config.output_settings.max_concerning_text_length || 300;

    const response = await this.client.chat.completions.parse({
      model: model,
      messages: [
        {
          role: 'system',
          content: this.getSystemPrompt(maxLength)
        },
        { role: 'user', content: prompt }
      ],
      response_format: zodResponseFormat(AnalysisResponseSchema, 'analysis_response')
    });

    const parsed = response.choices[0]?.message?.parsed;

    if (!parsed) {
      throw new Error('No response from AI');
    }

    // Filter: only return if violation found
    if (!parsed.found_violation) {
      return null;
    }

    return {
      page: parsed.page,
      concerning_text: parsed.concerning_text,
      reason: parsed.reason,
      suggestion: parsed.suggestion
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private getSystemPrompt(maxLength: number): string {
    const languageName = this.getLanguageName(this.language);
    return `You are a content compliance analyzer. Respond in ${languageName}. If you find a violation, provide the EXACT QUOTE from the text (max ${maxLength} characters), reason, and suggestion. If no violation is found, return found_violation: false.`;
  }

  private getLanguageName(code: string): string {
    const names: Record<string, string> = { en: 'English', vi: 'Vietnamese' };
    return names[code] || 'English';
  }
}

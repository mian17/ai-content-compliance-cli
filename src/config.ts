import * as fs from 'fs/promises';
import type { Config } from './types.js';

export async function loadConfig(configPath: string): Promise<Config> {
  const content = await fs.readFile(configPath, 'utf-8');
  const config: Config = JSON.parse(content);

  // Read model configuration from environment variables
  const baseUrl = process.env.AI_BASE_URL;
  const primaryModel = process.env.AI_PRIMARY_MODEL;
  const fallbackModel = process.env.AI_FALLBACK_MODEL;
  const requestTimeout = process.env.AI_REQUEST_TIMEOUT;
  const maxRetries = process.env.AI_MAX_RETRIES;

  // Override config values with environment variables if set
  if (baseUrl) {
    config.ai_config.base_url = baseUrl;
  }
  if (primaryModel) {
    config.ai_config.primary_model = primaryModel;
  }
  if (fallbackModel) {
    config.ai_config.fallback_model = fallbackModel;
  }
  if (requestTimeout) {
    config.ai_config.request_timeout = parseInt(requestTimeout, 10);
  }
  if (maxRetries) {
    config.ai_config.max_retries = parseInt(maxRetries, 10);
  }

  // Replace environment variable placeholders in api_key
  const apiKey = config.ai_config.api_key.replace(
    /\$\{(\w+)\}/g,
    (_, varName) => process.env[varName] || ''
  );
  config.ai_config.api_key = apiKey;

  if (!config.ai_config.api_key) {
    throw new Error('API key is required. Set OPENAI_API_KEY environment variable.');
  }

  // Validate required model configuration
  if (!config.ai_config.base_url) {
    throw new Error('Base URL is required. Set AI_BASE_URL environment variable or provide in config.');
  }
  if (!config.ai_config.primary_model) {
    throw new Error('Primary model is required. Set AI_PRIMARY_MODEL environment variable or provide in config.');
  }
  if (!config.ai_config.fallback_model) {
    throw new Error('Fallback model is required. Set AI_FALLBACK_MODEL environment variable or provide in config.');
  }

  return config;
}

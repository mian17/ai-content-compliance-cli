import * as fs from 'fs/promises';
import type { Config } from './types.js';

export async function loadConfig(configPath: string): Promise<Config> {
  const content = await fs.readFile(configPath, 'utf-8');
  const config: Config = JSON.parse(content);

  // Replace environment variable placeholders in all ai_config string values
  for (const key of Object.keys(config.ai_config) as Array<keyof Config['ai_config']>) {
    const value = config.ai_config[key];
    if (typeof value === 'string') {
      (config.ai_config[key] as string) = value.replace(
        /\$\{(\w+)\}/g,
        (_, varName) => process.env[varName] || ''
      );
    }
  }

  if (!config.ai_config.api_key) {
    throw new Error('API key is required. Set OPENAI_API_KEY environment variable.');
  }

  return config;
}

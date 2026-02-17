#!/usr/bin/env node

import { Command } from 'commander';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as url from 'url';
import { analyzeDocument } from './index.js';
import type { CLIOptions } from './types.js';

// Load environment variables from project root (not current working directory)
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const program = new Command();

program
  .name('ai-censor')
  .description('AI-powered content compliance analyzer for PDF documents')
  .version('1.0.0');

program
  .option('-i, --input <path>', 'Path to PDF file or directory (required)', '')
  .option('-o, --output <dir>', 'Output directory for CSV files (default: input directory)')
  .option('-c, --config <path>', 'Path to configuration JSON file (required)', '')
  .option('-l, --lang <code>', 'Output language for reason and suggestion (default: en)', 'en')
  .option('-v, --verbose', 'Enable verbose logging', false)
  .action(async (options) => {
    try {
      // Validate language
      const { SUPPORTED_LANGUAGES } = await import('./types.js');

      if (options.lang && !SUPPORTED_LANGUAGES[options.lang]) {
        const supported = Object.entries(SUPPORTED_LANGUAGES)
          .map(([code, name]) => `${code} (${name})`)
          .join(', ');
        console.error(`Error: Unsupported language '${options.lang}'. Supported languages: ${supported}`);
        process.exit(1);
      }

      // Validate required options
      if (!options.input) {
        console.error('Error: --input is required');
        process.exit(1);
      }

      if (!options.config) {
        console.error('Error: --config is required');
        process.exit(1);
      }

      const cliOptions: CLIOptions = {
        input: options.input,
        output: options.output,
        config: options.config,
        language: options.lang,
        verbose: options.verbose
      };

      await analyzeDocument(cliOptions);
      process.exit(0);
    } catch (error) {
      console.error(`Error: ${(error as Error).message}`);
      process.exit(3);
    }
  });

program.parse();

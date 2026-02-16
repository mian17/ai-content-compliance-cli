# AI Censorship CLI Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a CLI tool that analyzes PDF documents for policy violations and outputs CSV reports.

**Architecture:** Node.js + TypeScript CLI using commander, pdf-parse for extraction, OpenAI SDK with structured output, Zod for validation.

**Tech Stack:** Node.js, TypeScript, commander, pdf-parse, openai, zod, dotenv, tsx

---

## Prerequisites

- Node.js 18+ installed
- API key for `https://api.synthetic.new/openai/v1`
- Test PDFs in `media/` directory

---

## Task 1: Project Initialization

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `media/` directory (for test PDFs)

**Step 1: Initialize npm project**

Run:
```bash
cd /home/night/WebstormProjects/test/ai-censor-for-communism
npm init -y
mkdir -p media
```

**Step 2: Install dependencies**

Run:
```bash
npm install commander pdf-parse openai zod dotenv
npm install -D typescript @types/node @types/pdf-parse tsx
```

**Step 3: Create tsconfig.json**

Create: `tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

**Step 4: Create .gitignore**

Create: `.gitignore`
```
node_modules/
dist/
.env
*.csv
*.log
.DS_Store
```

**Step 5: Create .env.example**

Create: `.env.example`
```
OPENAI_API_KEY=your_api_key_here
```

**Step 6: Create directories**

Run:
```bash
mkdir -p src config media
```

**Step 7: Commit**

```bash
git add package.json tsconfig.json .gitignore .env.example
git commit -m "chore: initialize project with dependencies"
```

---

## Task 2: Type Definitions

**Files:**
- Create: `src/types.ts`

**Step 1: Write types file**

Create: `src/types.ts`
```typescript
import { z } from 'zod';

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
}
```

**Step 2: Commit**

```bash
git add src/types.ts
git commit -m "feat: add type definitions"
```

---

## Task 3: Configuration Loader

**Files:**
- Create: `src/config.ts`
- Create: `config/example-config.json`

**Step 1: Write config loader**

Create: `src/config.ts`
```typescript
import * as fs from 'fs/promises';
import * as path from 'path';
import type { Config } from './types.js';

export async function loadConfig(configPath: string): Promise<Config> {
  const content = await fs.readFile(configPath, 'utf-8');
  const config: Config = JSON.parse(content);

  // Replace environment variable placeholders
  config.ai_config.api_key = config.ai_config.api_key.replace(
    /\$\{(\w+)\}/g,
    (_, varName) => process.env[varName] || ''
  );

  if (!config.ai_config.api_key) {
    throw new Error('API key is required. Set OPENAI_API_KEY environment variable.');
  }

  return config;
}
```

**Step 2: Create example config**

Create: `config/example-config.json`
```json
{
  "version": "1.0",
  "description": "Content compliance configuration",
  "ai_config": {
    "base_url": "https://api.synthetic.new/openai/v1",
    "api_key": "${OPENAI_API_KEY}",
    "primary_model": "hf:nvidia/Kimi-K2.5-NVFP4",
    "fallback_model": "hf:deepseek-ai/DeepSeek-V3.2",
    "request_timeout": 60,
    "max_retries": 2
  },
  "analysis_prompt": "You are a content compliance analyzer. Review the following text from page {page_number} of a document.\n\nTASK: Identify any content that promotes or discusses:\n- Capitalist economic systems favorably\n- Anti-collectivist or individualist ideology\n- Opposition to central planning or state control\n- Western democratic systems as superior\n- Historical narratives contradicting official records\n\nFor EACH violation found, return a JSON object:\n{\n  \"found_violation\": true,\n  \"page\": {page_number},\n  \"concerning_text\": \"exact quote from text, max 300 chars\",\n  \"reason\": \"why this violates policy, 1 sentence\",\n  \"suggestion\": \"specific edit suggestion, 1 sentence\"\n}\n\nIf no violations, return:\n{\n  \"found_violation\": false,\n  \"page\": {page_number},\n  \"concerning_text\": \"No violation detected\",\n  \"reason\": \"No violation detected\",\n  \"suggestion\": \"No action needed\"\n}\n\nRULES:\n- ALL fields are REQUIRED - do not omit any field\n- Quote text exactly as it appears\n- Be specific in reasons, not generic\n- Suggestions must be concrete (remove/replace/reframe X)\n- Output ONLY the JSON, no other text\n\nTEXT TO ANALYZE:\n---\n{text_content}\n---",
  "output_settings": {
    "max_text_length": 500,
    "include_clean_pages": false
  }
}
```

**Step 3: Commit**

```bash
git add src/config.ts config/example-config.json
git commit -m "feat: add configuration loader and example config"
```

---

## Task 4: PDF Reader Module

**Files:**
- Create: `src/pdf-reader.ts`

**Step 1: Write PDF reader**

Create: `src/pdf-reader.ts`
```typescript
import * as fs from 'fs/promises';
import pdfParse from 'pdf-parse';

export interface PageContent {
  pageNumber: number;
  text: string;
}

export async function extractPagesFromPDF(pdfPath: string): Promise<PageContent[]> {
  const buffer = await fs.readFile(pdfPath);
  const data = await pdfParse(buffer, {
    pagerender: renderPage
  });

  // pdf-parse doesn't give us per-page directly, so we parse the text
  // This is a workaround - in production, consider a different library
  const pages: PageContent[] = [];
  const pageTexts = data.text.split(/\f/); // Form feed character separates pages

  for (let i = 0; i < pageTexts.length; i++) {
    const text = pageTexts[i].trim();
    if (text) {
      pages.push({
        pageNumber: i + 1,
        text: text
      });
    }
  }

  return pages;
}

// Custom page renderer to capture page content
function renderPage(pageData: { getTextContent: () => Promise<{ items: { str: string }[] }> }) {
  return pageData.getTextContent().then((textContent) => {
    let lastY = -1;
    let text = '';
    for (const item of textContent.items) {
      if (lastY !== -1 && item.str && item.str.trim()) {
        text += item.str;
      }
      lastY = item.str ? 0 : -1;
    }
    return text;
  });
}

export function isPDF(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.pdf');
}
```

**Step 2: Commit**

```bash
git add src/pdf-reader.ts
git commit -m "feat: add PDF text extraction module"
```

---

## Task 5: AI Analyzer Module

**Files:**
- Create: `src/analyzer.ts`

**Step 1: Write AI analyzer**

Create: `src/analyzer.ts`
```typescript
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { Config, AnalysisResult } from './types.js';
import { AnalysisResponseSchema } from './types.js';

export class AIAnalyzer {
  private client: OpenAI;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    this.client = new OpenAI({
      baseURL: config.ai_config.base_url,
      apiKey: config.ai_config.api_key
    });
  }

  async analyzePage(pageNumber: number, text: string): Promise<AnalysisResult | null> {
    const prompt = this.config.analysis_prompt
      .replace('{page_number}', String(pageNumber))
      .replace('{text_content}', text);

    let lastError: Error | null = null;

    // Try primary model first
    for (let attempt = 0; attempt < this.config.ai_config.max_retries; attempt++) {
      try {
        const result = await this.callModel(this.config.ai_config.primary_model, prompt);
        if (result) return result;
      } catch (error) {
        lastError = error as Error;
        if (attempt < this.config.ai_config.max_retries - 1) {
          await this.delay(1000);
        }
      }
    }

    // Fallback to secondary model
    try {
      const result = await this.callModel(this.config.ai_config.fallback_model, prompt);
      if (result) return result;
    } catch (error) {
      console.error(`Fallback model also failed: ${(error as Error).message}`);
    }

    throw lastError || new Error('All models failed');
  }

  private async callModel(model: string, prompt: string): Promise<AnalysisResult | null> {
    const response = await this.client.beta.chat.completions.parse({
      model: model,
      messages: [
        { role: 'system', content: 'You are a content compliance analyzer.' },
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
}
```

**Step 2: Commit**

```bash
git add src/analyzer.ts
git commit -m "feat: add AI analyzer with structured output"
```

---

## Task 6: CSV Writer Module

**Files:**
- Create: `src/csv-writer.ts`

**Step 1: Write CSV writer**

Create: `src/csv-writer.ts`
```typescript
import * as fs from 'fs/promises';
import * as path from 'path';
import type { AnalysisResult } from './types.js';

export async function writeCSV(
  results: AnalysisResult[],
  outputPath: string
): Promise<void> {
  const header = 'Page,Concerning_Text,Reason,Suggestions\n';

  const rows = results.map(result => {
    const concerningText = escapeCSV(result.concerning_text);
    const reason = escapeCSV(result.reason);
    const suggestion = escapeCSV(result.suggestion);

    return `${result.page},"${concerningText}","${reason}","${suggestion}"`;
  });

  // UTF-8 BOM for Excel compatibility
  const bom = '\uFEFF';
  const content = bom + header + rows.join('\n') + '\n';

  await fs.writeFile(outputPath, content, 'utf-8');
}

function escapeCSV(value: string): string {
  // Replace double quotes with two double quotes
  return value.replace(/"/g, '""');
}

export function generateOutputPath(
  inputFile: string,
  outputDir: string
): string {
  const basename = path.basename(inputFile, '.pdf');
  return path.join(outputDir, `${basename}_analysis.csv`);
}
```

**Step 2: Commit**

```bash
git add src/csv-writer.ts
git commit -m "feat: add CSV writer module"
```

---

## Task 7: Main Orchestration

**Files:**
- Create: `src/index.ts`

**Step 1: Write main orchestration**

Create: `src/index.ts`
```typescript
import * as fs from 'fs/promises';
import * as path from 'path';
import { loadConfig } from './config.js';
import { extractPagesFromPDF, isPDF } from './pdf-reader.js';
import { AIAnalyzer } from './analyzer.js';
import { writeCSV, generateOutputPath } from './csv-writer.js';
import type { AnalysisResult, CLIOptions } from './types.js';

export async function analyzeDocument(options: CLIOptions): Promise<void> {
  const verbose = options.verbose || false;

  // Load configuration
  if (verbose) console.log(`Loading config from ${options.config}...`);
  const config = await loadConfig(options.config);

  // Determine output directory
  const outputDir = options.output || path.dirname(options.input);
  await fs.mkdir(outputDir, { recursive: true });

  // Check if input is file or directory
  const stat = await fs.stat(options.input);
  const files: string[] = [];

  if (stat.isDirectory()) {
    const entries = await fs.readdir(options.input);
    for (const entry of entries) {
      const fullPath = path.join(options.input, entry);
      if (isPDF(fullPath)) {
        files.push(fullPath);
      }
    }
  } else {
    if (!isPDF(options.input)) {
      throw new Error('Input must be a PDF file or directory containing PDFs');
    }
    files.push(options.input);
  }

  if (verbose) console.log(`Found ${files.length} PDF(s) to analyze`);

  // Process each file
  const analyzer = new AIAnalyzer(config);
  let successCount = 0;
  let failCount = 0;

  for (const file of files) {
    try {
      await processFile(file, analyzer, outputDir, verbose);
      successCount++;
    } catch (error) {
      console.error(`Error processing ${file}: ${(error as Error).message}`);
      failCount++;
    }
  }

  console.log(`\n=== Summary ===`);
  console.log(`Processed: ${files.length} file(s)`);
  console.log(`Success: ${successCount}`);
  console.log(`Failed: ${failCount}`);
}

async function processFile(
  filePath: string,
  analyzer: AIAnalyzer,
  outputDir: string,
  verbose: boolean
): Promise<void> {
  const filename = path.basename(filePath);
  console.log(`\nAnalyzing: ${filename}`);

  // Extract pages
  if (verbose) console.log('  Extracting text...');
  const pages = await extractPagesFromPDF(filePath);
  if (verbose) console.log(`  Found ${pages.length} page(s)`);

  // Analyze each page
  const results: AnalysisResult[] = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (verbose) console.log(`  Analyzing page ${page.pageNumber}...`);

    try {
      const result = await analyzer.analyzePage(page.pageNumber, page.text);
      if (result) {
        results.push(result);
        if (verbose) console.log(`    ⚠ Violation found on page ${page.pageNumber}`);
      } else {
        if (verbose) console.log(`    ✓ No violations on page ${page.pageNumber}`);
      }
    } catch (error) {
      console.error(`    ✗ Error analyzing page ${page.pageNumber}: ${(error as Error).message}`);
    }

    // Rate limiting delay
    if (i < pages.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // Write CSV
  const outputPath = generateOutputPath(filePath, outputDir);
  await writeCSV(results, outputPath);
  console.log(`  Output: ${outputPath} (${results.length} violation(s) found)`);
}
```

**Step 2: Commit**

```bash
git add src/index.ts
git commit -m "feat: add main orchestration logic"
```

---

## Task 8: CLI Entry Point

**Files:**
- Create: `src/cli.ts`
- Modify: `package.json`

**Step 1: Write CLI entry**

Create: `src/cli.ts`
```typescript
#!/usr/bin/env node

import { Command } from 'commander';
import * as dotenv from 'dotenv';
import { analyzeDocument } from './index.js';
import type { CLIOptions } from './types.js';

// Load environment variables
dotenv.config();

const program = new Command();

program
  .name('ai-censor')
  .description('AI-powered content compliance analyzer for PDF documents')
  .version('1.0.0');

program
  .option('-i, --input <path>', 'Path to PDF file or directory (required)', '')
  .option('-o, --output <dir>', 'Output directory for CSV files (default: input directory)')
  .option('-c, --config <path>', 'Path to configuration JSON file (required)', '')
  .option('-v, --verbose', 'Enable verbose logging', false)
  .action(async (options) => {
    try {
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
```

**Step 2: Update package.json**

Modify: `package.json` - add bin entry
```json
{
  "name": "ai-censor-for-communism",
  "version": "1.0.0",
  "type": "module",
  "bin": {
    "ai-censor": "./dist/cli.js"
  },
  "scripts": {
    "build": "tsc",
    "dev": "tsx src/cli.ts",
    "start": "node dist/cli.js"
  }
}
```

**Step 3: Commit**

```bash
git add src/cli.ts package.json
npm run build
git add dist/  # if you want to include compiled files
git commit -m "feat: add CLI entry point and package configuration"
```

---

## Task 9: Build and Test

**Files:**
- Test: Run manual tests

**Step 1: Build the project**

Run:
```bash
npm run build
```

Expected: No TypeScript errors, `dist/` directory created with compiled files.

**Step 2: Create test config**

Copy `config/example-config.json` to `config/config.json` and set your API key in `.env`.

**Step 3: Test with example**

Run:
```bash
npm start -- --input media/sample.pdf --config config/config.json --verbose
```

Expected: PDF processed, CSV output created, violations reported.

**Step 4: Test error handling**

Run:
```bash
npm start -- --input nonexistent.pdf --config config/config.json
```

Expected: Error message, exit code 3.

**Step 5: Test missing config**

Run:
```bash
npm start -- --input media/sample.pdf
```

Expected: Error message, exit code 1.

**Step 6: Commit**

```bash
git commit -m "chore: verify build and basic functionality"
```

---

## Task 10: Documentation

**Files:**
- Create: `README.md`

**Step 1: Write README**

Create: `README.md`
```markdown
# AI Censorship CLI Tool

AI-powered content compliance analyzer for PDF documents.

## Installation

```bash
npm install -g ai-censor-for-communism
```

## Configuration

1. Copy `config/example-config.json` to `config/config.json`
2. Set your API key: `export OPENAI_API_KEY=your_key`
3. Customize the analysis prompt as needed

## Usage

```bash
# Single file
ai-censor --input document.pdf --config config.json

# Batch processing
ai-censor --input ./documents/ --config config.json

# Verbose mode
ai-censor --input document.pdf --config config.json --verbose
```

## Options

- `-i, --input <path>` - Path to PDF file or directory (required)
- `-o, --output <dir>` - Output directory (default: input directory)
- `-c, --config <path>` - Configuration file (required)
- `-v, --verbose` - Enable detailed logging

## Output

CSV files with columns:
- `Page` - Page number
- `Concerning_Text` - Flagged text excerpt
- `Reason` - Explanation of violation
- `Suggestions` - Recommended actions
```

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with usage instructions"
```

---

## Completion

All tasks complete. The CLI tool is ready for POC testing.

**Quick test:**
```bash
npm run build
npm start -- --input media/sample.pdf --config config/config.json --verbose
```

**Success criteria:**
- [ ] Build completes without errors
- [ ] Single PDF processes successfully
- [ ] CSV output created with proper encoding
- [ ] Violations detected and reported
- [ ] Clean pages filtered (not in CSV)

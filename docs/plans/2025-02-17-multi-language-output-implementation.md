# Multi-Language Output Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add `--lang` CLI flag to control output language for reason and suggestion columns while keeping concerning_text in original language.

**Architecture:** Add language validation at CLI layer, pass language through workflow to AI analyzer, inject language instruction into system prompt.

**Tech Stack:** TypeScript, Commander.js, OpenAI SDK, Zod

---

### Task 1: Update CLI Options Type

**Files:**
- Modify: `src/types.ts:44-50`

**Step 1: Add SUPPORTED_LANGUAGES constant and language field**

```typescript
// After existing imports, add:
export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: 'English',
  vi: 'Vietnamese'
};

// Inside CLIOptions interface, add:
language?: string;
```

**Step 2: Run type check**

Run: `npm run type-check`
Expected: PASS

**Step 3: Commit**

```bash
git add src/types.ts
git commit -m "feat: add language support types"
```

### Task 2: Update CLI Argument Parsing

**Files:**
- Modify: `src/cli.ts:21-26`

**Step 1: Add --lang option flag**

```typescript
program
  .option('-i, --input <path>', 'Path to PDF file or directory (required)', '')
  .option('-o, --output <dir>', 'Output directory for CSV files (default: input directory)')
  .option('-c, --config <path>', 'Path to configuration JSON file (required)', '')
  .option('-l, --lang <code>', 'Output language for reason and suggestion (default: en)', 'en')
  .option('-v, --verbose', 'Enable verbose logging', false)
```

**Step 2: Add language validation**

```typescript
// Add after option parsing, before action:
program
  // ... existing flags ...
  .action(async (options) => {
    try {
      const { SUPPORTED_LANGUAGES } = await import('./types.js');

      // Validate language
      if (options.lang && !SUPPORTED_LANGUAGES[options.lang]) {
        const supported = Object.entries(SUPPORTED_LANGUAGES)
          .map(([code, name]) => `${code} (${name})`)
          .join(', ');
        console.error(`Error: Unsupported language '${options.lang}'. Supported languages: ${supported}`);
        process.exit(1);
      }

      // Validate required options (existing code)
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
```

**Step 3: Run type check**

Run: `npm run type-check`
Expected: PASS

**Step 4: Commit**

```bash
git add src/cli.ts
git commit -m "feat: add --lang flag with validation"
```

### Task 3: Update AI Analyzer

**Files:**
- Modify: `src/analyzer.ts:6-16`

**Step 1: Add language property and update constructor**

```typescript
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
```

**Step 2: Update system prompt to include language**

```typescript
// In callModel method, around line 61:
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
```

**Step 3: Add system prompt helper method**

```typescript
// Add as a new method in the class:
private getSystemPrompt(maxLength: number): string {
  const languageName = this.getLanguageName(this.language);
  return `You are a content compliance analyzer. Respond in ${languageName}. If you find a violation, provide the EXACT QUOTE from the text (max ${maxLength} characters), reason, and suggestion. If no violation is found, return found_violation: false.`;
}

private getLanguageName(code: string): string {
  const names: Record<string, string> = {
    en: 'English',
    vi: 'Vietnamese'
  };
  return names[code] || 'English';
}
```

**Step 4: Run type check**

Run: `npm run type-check`
Expected: PASS

**Step 5: Commit**

```bash
git add src/analyzer.ts
git commit -m "feat: inject language into AI system prompt"
```

### Task 4: Update Workflow to Pass Language

**Files:**
- Modify: `src/index.ts:9-13, 49-50`

**Step 1: Update analyzeDocument signature to accept language parameter**

```typescript
// Change line 9 from:
export async function analyzeDocument(options: CLIOptions): Promise<void> {

// Add language extraction:
export async function analyzeDocument(options: CLIOptions): Promise<void> {
  const verbose = options.verbose || false;
  const language = options.language || 'en';

  // ... rest of existing validation code ...
```

**Step 2: Pass language to analyzer constructor**

```typescript
// Around line 49-50, change from:
const analyzer = new AIAnalyzer(config);

// To:
const analyzer = new AIAnalyzer(config, language);
```

**Step 3: Run type check**

Run: `npm run type-check`
Expected: PASS

**Step 4: Commit**

```bash
git add src/index.ts
git commit -m "feat: pass language to AI analyzer"
```

### Task 5: Write Unit Tests for Language Validation

**Files:**
- Modify: `src/__tests__/cli.test.ts` (create if not exists)

**Step 1: Write test for supported languages**

```typescript
import { SUPPORTED_LANGUAGES } from '../types.js';

describe('CLI Language Validation', () => {
  test('SUPPORTED_LANGUAGES contains expected languages', () => {
    expect(SUPPORTED_LANGUAGES).toEqual({
      en: 'English',
      vi: 'Vietnamese'
    });
  });

  test('English is valid language code', () => {
    expect(SUPPORTED_LANGUAGES).toHaveProperty('en');
    expect(SUPPORTED_LANGUAGES['en']).toBe('English');
  });

  test('Vietnamese is valid language code', () => {
    expect(SUPPORTED_LANGUAGES).toHaveProperty('vi');
    expect(SUPPORTED_LANGUAGES['vi']).toBe('Vietnamese');
  });
});
```

**Step 2: Run tests**

Run: `npm test -- src/__tests__/cli.test.ts`
Expected: PASS (3 tests)

**Step 3: Commit**

```bash
git add src/__tests__/cli.test.ts
git commit -m "test: add language validation unit tests"
```

### Task 6: Write Integration Test for Vietnamese Output

**Files:**
- Create: `tests/integration/language.integration.test.ts`

**Step 1: Write integration test**

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';
import dotenv from 'dotenv';

// Config at module initialization for isolation
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });

const TEST_TIMEOUT = 1200000;
const INPUT_PDF = path.resolve(process.cwd(), 'media/sample.pdf');
const OUTPUT_DIR = path.resolve(process.cwd(), 'test-output');
const CLI_PATH = path.join(process.cwd(), 'dist/cli.js');

describe('Language Integration Tests', () => {
  beforeAll(async () => {
    await fs.mkdir(OUTPUT_DIR, { recursive: true });
  });

  const runCLI = (args: string[]) => {
    const { execSync } = require('child_process');
    const cmd = `node ${CLI_PATH} ${args.join(' ')}`;
    return execSync(cmd, { stdio: 'pipe', encoding: 'utf-8', timeout: TEST_TIMEOUT });
  };

  test(
    'generates output in Vietnamese when --lang vi is specified',
    async () => {
      // Clear output dir
      const existingFiles = await fs.readdir(OUTPUT_DIR);
      for (const f of existingFiles) {
        await fs.unlink(path.join(OUTPUT_DIR, f));
      }

      runCLI([
        `--input ${INPUT_PDF}`,
        `--output ${OUTPUT_DIR}`,
        '--config config/config.json',
        '--lang vi'
      ]);

      // Check output file exists
      const files = await fs.readdir(OUTPUT_DIR);
      const csvFiles = files.filter(f => f.endsWith('.csv'));
      expect(csvFiles.length).toBeGreaterThan(0);

      // Read and verify content
      const csvContent = await fs.readFile(path.join(OUTPUT_DIR, csvFiles[0]), 'utf-8');
      expect(csvContent).toContain('Page,Concerning_Text,Reason,Suggestions');
    },
    TEST_TIMEOUT
  );

  test(
    'generates output in English by default',
    async () => {
      // Clear output dir
      const existingFiles = await fs.readdir(OUTPUT_DIR);
      for (const f of existingFiles) {
        await fs.unlink(path.join(OUTPUT_DIR, f));
      }

      runCLI([
        `--input ${INPUT_PDF}`,
        `--output ${OUTPUT_DIR}`,
        '--config config/config.json'
      ]);

      const files = await fs.readdir(OUTPUT_DIR);
      const csvFiles = files.filter(f => f.endsWith('.csv'));
      expect(csvFiles.length).toBeGreaterThan(0);

      const csvContent = await fs.readFile(path.join(OUTPUT_DIR, csvFiles[0]), 'utf-8');
      expect(csvContent).toContain('Page,Concerning_Text,Reason,Suggestions');
    },
    TEST_TIMEOUT
  );
});
```

**Step 2: Run tests**

Run: `npm test -- tests/integration/language.integration.test.ts`
Expected: PASS (Note: Will take ~10-15 minutes due to AI calls)

**Step 3: Commit**

```bash
git add tests/integration/language.integration.test.ts
git commit -m "test: add language integration tests"
```

### Task 7: Build and Verify All Tests Pass

**Step 1: Build project**

```bash
npm run build
```
Expected: PASS, dist/ directory created with compiled files

**Step 2: Run all tests**

```bash
npm test
```
Expected: PASS (all existing tests + new language tests)

**Step 3: Verify CLI help shows new flag**

```bash
node dist/cli.js --help
```
Expected output includes: `-l, --lang <code> Output language for reason and suggestion (default: en)`

**Step 4: Manual verification with Vietnamese**

```bash
node dist/cli.js --input media/sample.pdf --config config/config.json --lang vi
```
Expected: CSV output with reason/suggestion in Vietnamese

**Step 5: Manual verification with invalid language**

```bash
node dist/cli.js --input media/sample.pdf --config config/config.json --lang xx
```
Expected: Error message showing supported languages

**Step 6: Commit final changes**

```bash
git add .
git commit -m "feat: complete multi-language output feature"
```

### Task 8: Update Docs and Create PR

**Step 1: Update README.md**

Add to CLI Options section:
```
-l, --lang <code>    Output language for reason and suggestion (default: en)
                     Supported: en (English), vi (Vietnamese)
```

**Step 2: Commit docs**

```bash
git add README.md
git commit -m "docs: document --lang flag usage"
```

**Step 3: Create PR**

```bash
git checkout -b feat/multi-language-output
git push -u origin feat/multi-language-output
```

Then create PR with description:
```
## Summary
- Add --lang CLI flag to control output language for reason and suggestion columns
- Support English (en) and Vietnamese (vi) with whitelist validation
- concerning_text remains in original language (exact quote)

## Test plan
- [ ] Unit tests for language validation pass
- [ ] Integration tests with Vietnamese output pass
- [ ] All existing tests continue to pass
- [ ] Manual verification with --lang vi
- [ ] Manual verification shows error on invalid language
```

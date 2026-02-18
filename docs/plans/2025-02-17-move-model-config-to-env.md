# Move Model Configuration to Environment Variables

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move `base_url`, `primary_model`, `fallback_model` (and optionally `request_timeout`, `max_retries`) from committed JSON config to environment variables in `.env`.

**Architecture:** Update `AIConfig` interface to make model fields optional in JSON (read from env), modify `loadConfig()` to read these values directly from `process.env` with sensible defaults, update `.env.example` with new variables, and adjust all tests to set environment variables appropriately.

**Tech Stack:** TypeScript, Node.js, Vitest

---

## Prerequisites

Ensure these files exist and are understood:
- `/home/night/WebstormProjects/test/ai-censor-for-communism/src/types.ts` - Type definitions for `AIConfig`
- `/home/night/WebstormProjects/test/ai-censor-for-communism/src/config.ts` - Config loading with env substitution
- `/home/night/WebstormProjects/test/ai-censor-for-communism/tests/config.test.ts` - Config loader tests
- `/home/night/WebstormProjects/test/ai-censor-for-communism/tests/analyzer.test.ts` - Analyzer tests that use mock config
- `/home/night/WebstormProjects/test/ai-censor-for-communism/config/example-config.json` - Example committed config

---

## Task 1: Update AIConfig Interface

**Files:**
- Modify: `src/types.ts:10-17`

**Step 1: Update the AIConfig interface**

Make model-specific fields optional since they'll come from environment variables:

```typescript
export interface AIConfig {
  base_url: string;
  api_key: string;
  primary_model: string;
  fallback_model: string;
  request_timeout: number;
  max_retries: number;
}
```

Change to (keeping same structure, but we'll populate from env in loader):

```typescript
export interface AIConfig {
  base_url: string;
  api_key: string;
  primary_model: string;
  fallback_model: string;
  request_timeout: number;
  max_retries: number;
}
```

Actually - keep interface unchanged. The values will just be populated differently.

**Step 2: Commit**

```bash
git add src/types.ts
git commit -m "chore: prepare AIConfig for env-based configuration"
```

---

## Task 2: Update Config Loader to Read from Environment

**Files:**
- Modify: `src/config.ts:1-24`

**Step 1: Update loadConfig function to read model settings from env**

Replace the simple env substitution with explicit env var reading for model settings:

```typescript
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
```

**Step 2: Run tests to verify changes**

```bash
npm test
```

Expected: Tests fail because they don't set the new env vars.

**Step 3: Commit**

```bash
git add src/config.ts
git commit -m "feat: read model configuration from environment variables"
```

---

## Task 3: Update Config Tests

**Files:**
- Modify: `tests/config.test.ts:1-107`

**Step 1: Update existing tests to set required env vars**

Update the test file to set the new environment variables:

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import { loadConfig } from '../src/config.js';
import type { Config } from '../src/types.js';

const TEST_DIR = '/tmp/test-configs';

describe('config loader', () => {
  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    // Clear env vars
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_PRIMARY_MODEL;
    delete process.env.AI_FALLBACK_MODEL;
    delete process.env.AI_REQUEST_TIMEOUT;
    delete process.env.AI_MAX_RETRIES;
  });

  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_PRIMARY_MODEL;
    delete process.env.AI_FALLBACK_MODEL;
    delete process.env.AI_REQUEST_TIMEOUT;
    delete process.env.AI_MAX_RETRIES;
  });

  describe('loadConfig', () => {
    it('loads valid config file', async () => {
      const configPath = path.join(TEST_DIR, 'valid-config.json');
      const config = {
        version: '1.0',
        description: 'Test config',
        ai_config: {
          base_url: '', // Will be overridden by env
          api_key: '${OPENAI_API_KEY}',
          primary_model: '', // Will be overridden by env
          fallback_model: '', // Will be overridden by env
          request_timeout: 60,
          max_retries: 2,
        },
        analysis_prompt: 'Analyze this',
        output_settings: {
          max_text_length: 500,
          include_clean_pages: false,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config, null, 2));
      process.env.OPENAI_API_KEY = 'test-api-key-123';
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';

      const result = await loadConfig(configPath);

      expect(result.ai_config.api_key).toBe('test-api-key-123');
      expect(result.ai_config.base_url).toBe('https://api.example.com');
      expect(result.ai_config.primary_model).toBe('gpt-4');
      expect(result.ai_config.fallback_model).toBe('gpt-3.5');
      expect(result.output_settings.include_clean_pages).toBe(false);
    });

    it('throws error when file does not exist', async () => {
      const configPath = path.join(TEST_DIR, 'nonexistent.json');

      await expect(loadConfig(configPath)).rejects.toThrow();
    });

    it('throws error when API key is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-api-key.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';

      await expect(loadConfig(configPath)).rejects.toThrow('API key is required');
    });

    it('throws error when base_url is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-base-url.json');
      const config = {
        ai_config: {
          base_url: '',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      // AI_BASE_URL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Base URL is required');
    });

    it('throws error when primary_model is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-primary-model.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: '',
          fallback_model: 'gpt-3.5',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      // AI_PRIMARY_MODEL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Primary model is required');
    });

    it('throws error when fallback_model is not set', async () => {
      const configPath = path.join(TEST_DIR, 'no-fallback-model.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: '',
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      // AI_FALLBACK_MODEL not set

      await expect(loadConfig(configPath)).rejects.toThrow('Fallback model is required');
    });

    it('uses config file values when env vars are not set', async () => {
      const configPath = path.join(TEST_DIR, 'config-values.json');
      const config = {
        ai_config: {
          base_url: 'https://config-file-url.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'config-primary',
          fallback_model: 'config-fallback',
          request_timeout: 30,
          max_retries: 3,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      // No AI_* env vars set

      const result = await loadConfig(configPath);

      expect(result.ai_config.base_url).toBe('https://config-file-url.com');
      expect(result.ai_config.primary_model).toBe('config-primary');
      expect(result.ai_config.fallback_model).toBe('config-fallback');
      expect(result.ai_config.request_timeout).toBe(30);
      expect(result.ai_config.max_retries).toBe(3);
    });

    it('overrides config file values with environment variables', async () => {
      const configPath = path.join(TEST_DIR, 'override.json');
      const config = {
        ai_config: {
          base_url: 'https://config-url.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'config-primary',
          fallback_model: 'config-fallback',
          request_timeout: 30,
          max_retries: 3,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://env-url.com';
      process.env.AI_PRIMARY_MODEL = 'env-primary';
      process.env.AI_FALLBACK_MODEL = 'env-fallback';
      process.env.AI_REQUEST_TIMEOUT = '120';
      process.env.AI_MAX_RETRIES = '5';

      const result = await loadConfig(configPath);

      expect(result.ai_config.base_url).toBe('https://env-url.com');
      expect(result.ai_config.primary_model).toBe('env-primary');
      expect(result.ai_config.fallback_model).toBe('env-fallback');
      expect(result.ai_config.request_timeout).toBe(120);
      expect(result.ai_config.max_retries).toBe(5);
    });

    it('parses numeric env vars correctly', async () => {
      const configPath = path.join(TEST_DIR, 'numeric.json');
      const config = {
        ai_config: {
          base_url: 'https://api.example.com',
          api_key: '${OPENAI_API_KEY}',
          primary_model: 'gpt-4',
          fallback_model: 'gpt-3.5',
          request_timeout: 60,
          max_retries: 2,
        },
      };

      await fs.writeFile(configPath, JSON.stringify(config));
      process.env.OPENAI_API_KEY = 'test-key';
      process.env.AI_BASE_URL = 'https://api.example.com';
      process.env.AI_PRIMARY_MODEL = 'gpt-4';
      process.env.AI_FALLBACK_MODEL = 'gpt-3.5';
      process.env.AI_REQUEST_TIMEOUT = '90';
      process.env.AI_MAX_RETRIES = '4';

      const result = await loadConfig(configPath);

      expect(result.ai_config.request_timeout).toBe(90);
      expect(result.ai_config.max_retries).toBe(4);
      expect(typeof result.ai_config.request_timeout).toBe('number');
      expect(typeof result.ai_config.max_retries).toBe('number');
    });
  });
});
```

**Step 2: Run tests**

```bash
npm test tests/config.test.ts
```

Expected: All 8 tests pass.

**Step 3: Commit**

```bash
git add tests/config.test.ts
git commit -m "test: update config tests for environment-based model configuration"
```

---

## Task 4: Update Analyzer Tests

**Files:**
- Modify: `tests/analyzer.test.ts:24-43`

**Step 1: Set environment variables in beforeEach**

```typescript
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

  // ... rest of tests remain the same
});
```

**Step 2: Run tests**

```bash
npm test tests/analyzer.test.ts
```

Expected: All 5 tests pass.

**Step 3: Commit**

```bash
git add tests/analyzer.test.ts
git commit -m "test: update analyzer tests with env var setup"
```

---

## Task 5: Update Example Config File

**Files:**
- Modify: `config/example-config.json:1-17`

**Step 1: Remove sensitive/model values from example config**

The example config should now only contain non-sensitive settings. Model configuration comes from environment.

```json
{
  "version": "1.0",
  "description": "Content compliance configuration",
  "ai_config": {
    "base_url": "",
    "api_key": "${OPENAI_API_KEY}",
    "primary_model": "",
    "fallback_model": "",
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

**Step 2: Commit**

```bash
git add config/example-config.json
git commit -m "chore: remove hardcoded model config from example config"
```

---

## Task 6: Create/Update .env.example

**Files:**
- Create: `.env.example`

**Step 1: Create .env.example with all required variables**

```bash
cat > /home/night/WebstormProjects/test/ai-censor-for-communism/.env.example << 'EOF'
# OpenAI-compatible API configuration
OPENAI_API_KEY=your-api-key-here

# Model configuration (REQUIRED - can also be provided in config file)
AI_BASE_URL=https://api.openai.com/v1
AI_PRIMARY_MODEL=gpt-4o-mini
AI_FALLBACK_MODEL=gpt-3.5-turbo

# Optional settings (will use config file values if not set)
AI_REQUEST_TIMEOUT=60
AI_MAX_RETRIES=2
EOF
```

**Step 2: Commit**

```bash
git add .env.example
git commit -m "chore: add .env.example with model configuration variables"
```

---

## Task 7: Update README Documentation

**Files:**
- Modify: `README.md:11-16`

**Step 1: Replace the Configuration section**

Update the README Configuration section to explain the new environment variable approach:

```markdown
## Configuration

### 1. Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required variables:
- `OPENAI_API_KEY` - Your API key for the AI service
- `AI_BASE_URL` - Base URL for the API endpoint (e.g., `https://api.openai.com/v1`)
- `AI_PRIMARY_MODEL` - Primary model to use (e.g., `gpt-4o-mini`)
- `AI_FALLBACK_MODEL` - Fallback model if primary fails (e.g., `gpt-3.5-turbo`)

Optional variables:
- `AI_REQUEST_TIMEOUT` - Request timeout in seconds (default: 60)
- `AI_MAX_RETRIES` - Max retry attempts (default: 2)

### 2. Config File

Copy `config/example-config.json` to `config/config.json`:

```bash
cp config/example-config.json config/config.json
```

The config file contains:
- `analysis_prompt` - Customize the analysis instructions
- `output_settings` - Control output formatting

Model settings in the config file are optional and will be overridden by environment variables if set.
```

**Step 2: Update the Usage section example**

Also update the Usage section to show loading from `.env`:

```markdown
## Usage

Load environment variables first:

```bash
# Load .env file
export $(cat .env | xargs)

# Single file
npm start -- --input document.pdf --config config/config.json

# Batch processing
npm start -- --input ./documents/ --config config/config.json

# Verbose mode
npm start -- --input document.pdf --config config/config.json --verbose
```
```

**Step 3: Verify the README renders correctly**

Preview the markdown to ensure proper formatting.

**Step 4: Commit**

```bash
git add README.md
git commit -m "docs: update README with environment variable configuration"
```

---

## Task 8: Run Full Test Suite

**Step 1: Run all tests**

```bash
npm test
```

Expected: All 32+ tests pass.

**Step 2: Commit**

```bash
git commit -m "chore: verify all tests pass after refactoring" --allow-empty
```

---

## Task 9: Verify Build

**Step 1: Type check and build**

```bash
npx tsc --noEmit
```

Expected: No type errors.

**Step 2: Commit**

```bash
git commit -m "chore: verify TypeScript build passes" --allow-empty
```

---

## Summary

After this refactoring:

1. **Sensitive configuration** (API key, base URL, models) is no longer committed
2. **Environment variables** control model configuration:
   - `OPENAI_API_KEY` - API authentication
   - `AI_BASE_URL` - API endpoint
   - `AI_PRIMARY_MODEL` - Primary model name
   - `AI_FALLBACK_MODEL` - Fallback model name
   - `AI_REQUEST_TIMEOUT` - Request timeout (optional)
   - `AI_MAX_RETRIES` - Max retry attempts (optional)

3. **Config file** (`config.json`) now only contains:
   - `analysis_prompt` - The prompt template
   - `output_settings` - Output formatting options

4. **Validation** ensures required values are present from either env or config

5. **Tests** validate both env override and config file fallback behavior

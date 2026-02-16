# AI Censorship CLI Tool - Design Document

**Date:** 2026-02-16
**Status:** Approved
**Tech Stack:** Node.js + TypeScript + pdf-parse + commander

---

## 1. Overview

A CLI tool that analyzes PDF documents to identify content that may violate communism ideals, generating a structured CSV report with evidence, reasoning, and censorship suggestions.

**Scope:** POC (2-week timeline)
**Success Criteria:** 70%+ detection recall, reliable CSV output, handles 100-page PDFs

---

## 2. Architecture

### High-Level Flow

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Input     │────▶│  PDF Parser  │────▶│  Extractor  │
│  (CLI)      │     │  (pdf-parse) │     │             │
└─────────────┘     └──────────────┘     └─────────────┘
                                                   │
                                                   ▼
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Output    │◀────│  CSV Writer  │◀────│   Analyzer  │
│   (CSV)     │     │              │     │   (AI)      │
└─────────────┘     └──────────────┘     └─────────────┘
                                                  ▲
┌─────────────┐                                  │
│   Config    │──────────────────────────────────┘
│  (JSON)     │
└─────────────┘
```

### Component Responsibilities

1. **CLI Module** (`src/cli.ts`)
   - Parse arguments using `commander`
   - Validate inputs (file exists, PDF format)
   - Orchestrate workflow
   - Display progress and summary

2. **PDF Reader** (`src/pdf-reader.ts`)
   - Extract text per page using `pdf-parse`
   - Maintain page number association
   - Handle Vietnamese Unicode characters
   - Handle extraction errors gracefully

3. **AI Analyzer** (`src/analyzer.ts`)
   - Send text to OpenAI-compatible API
   - Use custom base URL: `https://api.synthetic.new/openai/v1`
   - Primary model: `hf:nvidia/Kimi-K2.5-NVFP4`
   - Fallback model: `hf:deepseek-ai/DeepSeek-V3.2`
   - Use OpenAI SDK structured output with Zod schema
   - Basic retry logic (2 attempts, 1-second delay)
   - Parse validated JSON response

4. **CSV Writer** (`src/csv-writer.ts`)
   - Format results to CSV
   - UTF-8 with BOM encoding
   - Handle special characters/escaping

5. **Config Loader** (`src/config.ts`)
   - Load and validate JSON configuration
   - Support environment variable substitution

---

## 3. Directory Structure

```
ai-censor-for-communism/
├── src/
│   ├── cli.ts              # Entry point, CLI argument parsing
│   ├── index.ts            # Main orchestration
│   ├── pdf-reader.ts       # PDF text extraction
│   ├── analyzer.ts         # AI analysis client
│   ├── csv-writer.ts       # CSV output generation
│   └── config.ts           # Configuration loading
├── dist/                   # Compiled JavaScript (gitignored)
├── docs/
│   ├── PRD-AI-Censorship-Tool.md
│   └── plans/
│       └── 2026-02-16-ai-censorship-cli-design.md
├── config/
│   └── example-config.json
├── tests/                  # Test PDFs (user-provided)
├── package.json
├── tsconfig.json
└── README.md
```

---

## 4. Data Flow

### Input → Processing → Output

1. **CLI receives** `--input <path> --output <dir> --config <config.json>`
2. **Validate** all paths exist
3. **Load** configuration file
4. **For each PDF:**
   - Extract text page-by-page
   - For each page:
     - Send to AI with configured prompt
     - Parse and validate JSON response
     - **Filter:** Only add to results if `found_violation` is `true`
   - Write violation results to `{filename}_analysis.csv`
5. **Display** summary statistics
6. **Exit** with appropriate code

### AI Response Schema (Structured Output)

Uses OpenAI SDK's structured output with Zod schema:

```typescript
import { z } from 'zod';

const AnalysisResponseSchema = z.object({
  found_violation: z.boolean(),
  page: z.number().int().positive(),
  concerning_text: z.string().max(300),
  reason: z.string(),
  suggestion: z.string()
});

type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
```

**Schema Requirements:**
- `found_violation`: Boolean indicating if violation exists
- `page`: Page number where violation was found (1-indexed)
- `concerning_text`: Exact quoted text (max 300 chars) - **REQUIRED**
- `reason`: Explanation of violation - **REQUIRED**
- `suggestion`: Recommended action - **REQUIRED**

**Note:** When `found_violation` is `false`, the application filters out that result and does NOT write it to the CSV. The placeholder values satisfy schema validation while keeping the CSV clean (only violations included).

**Prompt Update Required:** The analysis prompt must be updated to specify that all fields are required and to include the page number in the output.

### CSV Output Schema

```csv
Page,Concerning_Text,Reason,Suggestions
3,"The capitalist system...","References capitalist ideology...","Remove paragraph..."
```

---

## 5. Configuration

### Config File Structure

```json
{
  "ai_config": {
    "base_url": "https://api.synthetic.new/openai/v1",
    "api_key": "${OPENAI_API_KEY}",
    "primary_model": "hf:nvidia/Kimi-K2.5-NVFP4",
    "fallback_model": "hf:deepseek-ai/DeepSeek-V3.2",
    "request_timeout": 60,
    "max_retries": 2
  },
  "analysis_prompt": "You are a content compliance analyzer...",
  "output_settings": {
    "max_text_length": 500,
    "include_clean_pages": false
  }
}
```

### Environment Variables

- `OPENAI_API_KEY` - API key for synthetic.new endpoint

---

## 6. Error Handling

| Error Type | Handling |
|------------|----------|
| Corrupted PDF | Skip with warning, continue processing |
| AI API failure | Retry up to 2 times, then use fallback model |
| Network timeout | Log error, continue with next page |
| Invalid config | Exit with code 2, display error |
| JSON parse error | Log page as failed, continue |

---

## 7. CLI Interface

### Usage

```bash
# Single file
ai-censor --input document.pdf --output ./reports --config config.json

# Batch processing
ai-censor --input ./documents/ --output ./reports --config config.json

# Verbose mode
ai-censor --input document.pdf --config config.json --verbose
```

### Options

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `-i, --input` | Yes | - | Path to PDF file or directory |
| `-o, --output` | No | Input dir | Directory for CSV output |
| `-c, --config` | Yes | - | Path to configuration JSON |
| `-v, --verbose` | No | false | Enable detailed logging |

### Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Invalid arguments |
| 2 | Configuration error |
| 3 | Processing error |

---

## 8. Dependencies

### Production

- `commander` - CLI framework
- `pdf-parse` - PDF text extraction
- `openai` - OpenAI SDK (with structured output support)
- `zod` - Schema validation for structured output
- `dotenv` - Environment variables

### Development

- `typescript` - TypeScript compiler
- `@types/node` - Node.js types
- `tsx` - TypeScript execution

---

## 9. TypeScript Types

```typescript
// src/types.ts

import { z } from 'zod';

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

export interface AnalysisResult {
  page: number;
  concerning_text: string;
  reason: string;
  suggestion: string;
}

// Zod schema for structured output validation
export const AnalysisResponseSchema = z.object({
  found_violation: z.boolean(),
  page: z.number().int().positive(),
  concerning_text: z.string().max(300),
  reason: z.string(),
  suggestion: z.string()
});

export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
```

---

## 10. POC Success Criteria

| Criterion | Target | How to Validate |
|-----------|--------|-----------------|
| Detection | 70%+ recall | Run test PDFs with known violations, manually verify flags |
| Actionability | 100% of flags have all fields | Each violation has concerning_text, reason, and suggestion |
| Reliability | 100% completion | Process 100-page PDF without crashes or hangs |
| Output Quality | CSV opens correctly | File opens in Excel/LibreOffice with proper UTF-8 encoding |

**POC Done When**: Test PDFs run through tool, CSV output reviewed, and viability confirmed.

---

## 11. Future Considerations

- OCR support for scanned PDFs
- Confidence scoring per flag
- Web interface
- Database storage
- Multi-language support

---

**End of Design Document**

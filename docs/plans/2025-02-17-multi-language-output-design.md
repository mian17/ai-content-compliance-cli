# Multi-Language Output Design

## Overview

Add language selection for `suggestion` and `reason` columns in CSV output, while keeping `concerning_text` in original language. The AI generates suggestions and reasons in the requested language.

## Requirements

1. **Language Selection**: User specifies language via `--lang` CLI flag
2. **Supported Languages**: English (en), Vietnamese (vi) - whitelist validated
3. **Default Language**: English when not specified
4. **Column Behavior**:
   - `concerning_text`: Remains in original PDF text language (exact quote)
   - `reason`: Generated in selected language
   - `suggestion`: Generated in selected language

## Architecture

### Language Flow

```
CLI --lang vi → Validation → Analysis → AI Prompt (with language) → Output
```

### Components

#### 1. CLI Layer (`src/cli.ts`)
- Add `--lang <code>` optional flag
- Default value: `"en"`
- Validate against whitelist: `{ en: "English", vi: "Vietnamese" }`
- Throw descriptive error on invalid language

#### 2. Types (`src/types.ts`)
- Add `language?: string` to `CLIOptions` interface
- Add `SUPPORTED_LANGUAGES` constant: `Record<string, string>`

#### 3. Analyzer Layer (`src/analyzer.ts`)
- Constructor accepts optional `language` parameter (default: "en")
- System prompt modified to include language instruction
- System prompt pattern: `You are a content compliance analyzer. Respond in [LANGUAGE]. If you find a violation...`

#### 4. Workflow Layer (`src/index.ts`)
- Pass `language` from CLI options to `AIAnalyzer` constructor
- No other workflow changes (CSV writer unchanged)

## System Prompt Modification

**Before:**
```
You are a content compliance analyzer. If you find a violation, provide the EXACT QUOTE from the text (max 300 characters), reason, and suggestion.
```

**After (with language):**
```
You are a content compliance analyzer. Respond in Vietnamese. If you find a violation, provide the EXACT QUOTE from the text (max 300 characters), reason, and suggestion.
```

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Invalid language code | Error: `Supported languages: en (English), vi (Vietnamese)` |
| Missing language flag | Default to English (en) |
| Model language failure | Model-dependent, not handled (assumes model supports requested language) |

## No-Changes Required

| Component | Reason |
|-----------|--------|
| `csv-writer.ts` | Output format unchanged, only content language differs |
| `pdf-reader.ts` | Not related to language |
| `config.ts` | Language is CLI-level, not config-file level |
| Analysis schema | Zod schema validates format, not language |

## Testing Strategy

1. **Unit Tests** (`src/__tests__/cli.test.ts`):
   - Test language validation (valid: en, vi)
   - Test language validation (invalid throws error)
   - Test default language (en)

2. **Integration Tests** (`tests/integration/workflow.test.ts`):
   - Test Vietnamese output (--lang vi)
   - Verify concerning_text unchanged
   - Verify reason/suggestion in Vietnamese

3. **Manual Testing**:
   - Run with `--lang en` (default behavior)
   - Run with `--lang vi`
   - Run with invalid `--lang xx` (should error)

## Migration Path

- **Backward Compatible**: Existing behavior preserved when `--lang` not specified (defaults to English)
- **No Breaking Changes**: Existing configs, CSV format, and tests continue to work

## Future Extensions

If whitelist-based validation proves limiting:
1. Support ISO 639-1 format validation instead of whitelist
2. Add localization for CLI messages
3. Add language-specific prompt templates per language

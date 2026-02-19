# AI Content Compliance CLI Tool

AI-powered content compliance analyzer for PDF documents.

## Installation

```bash
npm install
```

## Configuration

### 1. Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required variables:
- `OPENAI_API_KEY` - Your API key for the AI service
- `AI_BASE_URL` - Base URL for the API endpoint (enables usage with OpenAI-compatible endpoints for alternative AI providers, e.g., `https://api.openai.com/v1`)
- `AI_PRIMARY_MODEL` - Primary model to use (e.g., `gpt-4o-mini`)
- `AI_FALLBACK_MODEL` - Fallback model if primary fails (e.g., `gpt-3.5-turbo`)

Optional variables:
- `AI_REQUEST_TIMEOUT` - Request timeout in seconds (default: 60)
- `AI_MAX_RETRIES` - Max retry attempts (default: 2)

### 2. Config File

Copy `config/communism-config.json` to `config/config.json`:

```bash
cp config/communism-config.json config/config.json
```

The config file contains:
- Use `communism-config.json` for "communism mode" (detects capitalist/anti-collectivist content)
- `analysis_prompt` - Customize the analysis instructions
- `output_settings` - Control output formatting

Model settings in the config file are optional and will be overridden by environment variables if set.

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

# Vietnamese output
npm start -- --input document.pdf --config config/config.json --lang vi
```

## Options

- `-i, --input <path>` - Path to PDF file or directory (required)
- `-o, --output <dir>` - Output directory (default: input directory)
- `-c, --config <path>` - Configuration file (required)
- `-l, --lang <code>` - Output language for reason and suggestion (default: en)
  - Supported: `en` (English), `vi` (Vietnamese)
  - `concerning_text` remains in original language (exact quote)
- `-v, --verbose` - Enable detailed logging

## Output

CSV files with columns:
- `Page` - Page number
- `Concerning_Text` - Flagged text excerpt
- `Reason` - Explanation of violation
- `Suggestions` - Recommended actions

## Development

```bash
# Run tests
npm test

# Watch mode
npm run test:watch

# Build
npm run build

# Dev mode
npm run dev -- --input document.pdf --config config/config.json
```

## Testing

This project follows strict TDD (Test-Driven Development):
- 57 tests across 11 test files
- Unit tests + integration tests with real API calls
- RED → GREEN → REFACTOR cycle
- All tests passing

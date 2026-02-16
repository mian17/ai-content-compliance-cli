# AI Censorship CLI Tool

AI-powered content compliance analyzer for PDF documents.

## Installation

```bash
npm install
```

## Configuration

1. Copy `config/example-config.json` to `config/config.json`
2. Set your API key: `export OPENAI_API_KEY=your_key`
3. Customize the analysis prompt as needed

## Usage

```bash
# Single file
npm start -- --input document.pdf --config config/config.json

# Batch processing
npm start -- --input ./documents/ --config config/config.json

# Verbose mode
npm start -- --input document.pdf --config config/config.json --verbose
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
- 32 unit tests covering all modules
- RED → GREEN → REFACTOR cycle
- All tests passing

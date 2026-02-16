# Product Requirements Document (PRD)

## AI-Powered Content Compliance Analyzer for Communism Ideals

**Version:** 1.0
**Date:** 2026-02-16
**Status:** Draft - MVP
**Author:** Business Analysis Team

---

## 1. Executive Summary

This document outlines requirements for a command-line tool that analyzes PDF documents to identify content that may violate communism ideals. The tool uses AI to examine each page, flags concerning content, and generates a structured CSV report with evidence, reasoning, and censorship suggestions.

**Target Users:** Content reviewers, compliance officers, archivists
**Delivery:** CLI application (Node.js/Python)
**Timeline:** MVP - 2 weeks

---

## 2. Problem Statement

Manual review of documents for political compliance is time-consuming, inconsistent, and prone to human error. There is a need for an automated tool that can:
- Process large volumes of documents efficiently
- Apply consistent criteria across all pages
- Provide clear evidence and actionable recommendations
- Output structured data for further processing

---

## 3. Objectives

1. **Automate Detection:** Automatically scan PDF pages and identify non-compliant content
2. **Provide Evidence:** For each flagged page, extract the specific concerning text
3. **Explain Reasoning:** Document why the content was flagged with clear rationale
4. **Suggest Actions:** Provide concrete censorship recommendations
5. **Enable Batch Processing:** Support both single file and directory processing

---

## 4. Scope

### In Scope (MVP)
- PDF format support only
- Single file processing
- Batch/directory processing
- CSV output format
- Configurable detection criteria via JSON file
- CLI interface with progress indication
- Page-level analysis (not paragraph-level)

### Out of Scope (Future Releases)
- Other document formats (Word, HTML, etc.)
- Real-time monitoring
- Web API or GUI
- Database storage
- Authentication/authorization
- Audit logging
- Multi-language support (beyond what AI model provides)

---

## 5. Functional Requirements

### FR-001: Document Input
**Priority:** Must Have
- Accept single PDF file path as input
- Accept directory path containing multiple PDFs
- Validate file existence and format
- Skip non-PDF files with warning

### FR-002: Text Extraction
**Priority:** Must Have
- Extract text content from each PDF page
- Maintain page number association
- Handle Vietnamese Unicode characters (ă, â, ê, ô, ơ, ư, đ)
- Handle scanned PDFs (OCR) - *if library supports, otherwise defer*
- Handle extraction errors gracefully

### FR-003: Content Analysis
**Priority:** Must Have
- Send each page's text to AI model for analysis (Claude 3.5 Sonnet)
- AI uses model's knowledge of communism ideals
- AI prompt must specify analysis of Vietnamese text content
- Apply configurable criteria from JSON file
- Support for prohibited keywords, phrases, topics
- Return structured response per page

### FR-004: Detection Criteria
**Priority:** Must Have
- Load criteria from external JSON configuration file
- Support categories:
  - Prohibited keywords/phrases
  - Prohibited topics/concepts
  - Sensitive political references
- Merge AI model knowledge with custom criteria

### FR-005: CSV Output Generation
**Priority:** Must Have
- Generate CSV with columns:
  - `Page` - Page number (integer)
  - `Concerning_Text` - The flagged text excerpt
  - `Reason` - Explanation of violation
  - `Suggestions` - Recommended censorship actions
- Handle CSV escaping for special characters
- Output encoding: UTF-8 with BOM for Excel compatibility
- Include header row

### FR-006: Output Location
**Priority:** Must Have
- Accept output directory parameter
- Default to input file's directory
- Naming convention: `{original_filename}_analysis.csv`
- For batch: Create separate CSV per PDF

### FR-007: CLI Interface
**Priority:** Must Have
- Command structure: `analyze --input <path> --output <dir> --config <config.json>`
- Display progress during processing
- Show summary statistics at completion
- Provide help text (`--help`)
- Return appropriate exit codes (0=success, 1=error)

### FR-008: Error Handling
**Priority:** Must Have
- Handle corrupted PDFs (skip with warning)
- Handle AI API failures (retry with backoff)
- Handle network timeouts
- Log errors to stderr
- Continue processing remaining files on error

---

## 6. Non-Functional Requirements

### NFR-001: Performance
- Process single 100-page PDF in under 10 minutes (sequential) or 3 minutes (parallel with rate limiting)
- Support PDFs up to 500 pages
- Handle file sizes up to 100MB

### NFR-002: Reliability
- 95% success rate for valid PDFs
- Graceful degradation on API rate limits
- Resume capability not required for MVP

### NFR-003: Usability
- Clear error messages
- Progress indication for long operations
- Simple configuration format
- No external dependencies beyond standard installation

### NFR-004: Maintainability
- Modular code structure
- Logging for troubleshooting
- Configuration-driven detection logic

---

## 7. User Stories

### US-001: Single Document Review
> As a content reviewer, I want to analyze a single PDF so that I can quickly identify non-compliant content.

**Acceptance Criteria:**
- Run command with PDF path
- Receive CSV file with flagged pages
- See progress during processing
- Review results in spreadsheet application

### US-002: Batch Processing
> As a compliance officer, I want to process an entire directory of PDFs so that I can review documents at scale.

**Acceptance Criteria:**
- Point tool at directory
- Process all PDFs in directory
- Generate one CSV per PDF
- Summary report of all processed files

### US-003: Custom Criteria
> As an administrator, I want to configure detection criteria so that the tool aligns with current policy requirements.

**Acceptance Criteria:**
- Edit JSON configuration file
- Add/remove prohibited keywords
- Add/remove sensitive topics
- Changes apply on next run

### US-004: Output Organization
> As an archivist, I want to specify where reports are saved so that I can organize outputs properly.

**Acceptance Criteria:**
- Specify output directory via CLI flag
- CSV saved to specified location
- Original files remain unchanged

---

## 8. Data Model

### Configuration File Schema (config.json)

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
  "detection_rules": {
    "prohibited_keywords": [
      "capitalism",
      "democratic opposition",
      "regime change"
    ],
    "prohibited_phrases": [
      "overthrow the government",
      "anti-communist"
    ],
    "sensitive_topics": [
      "criticism of party leadership",
      "historical revisionism"
    ]
  },
  "analysis_prompt": "You are a content compliance analyzer...",
  "output_settings": {
    "max_text_length": 500,
    "include_clean_pages": false
  }
}
```

**Note on `ai_config`:**
- `base_url`: Custom API endpoint for OpenAI-compatible SDK
- `api_key`: Environment variable reference (actual key loaded from env)
- `primary_model`: Primary model for analysis (Kimi-K2.5-NVFP4)
- `fallback_model`: Fallback model if primary fails (DeepSeek-V3.2)
- Both models use HuggingFace ID format with `hf:` prefix via synthetic API

**Note on `analysis_prompt`**: The prompt template should include `{page_number}` and `{text_content}` placeholders which will be replaced at runtime with the actual page number and extracted text content. See Appendix A for a complete example prompt.

### Output CSV Schema

| Column | Type | Description |
|--------|------|-------------|
| Page | Integer | Page number where concerning content was found |
| Concerning_Text | String | The specific text excerpt flagged (max 500 chars) |
| Reason | String | Explanation of why content violates policy |
| Suggestions | String | Recommended action to censor/modify content |

### AI Response Format (Structured Output)

The AI must return a JSON object with **ALL fields required**:

```json
{
  "found_violation": true,
  "page": 5,
  "concerning_text": "exact quoted text from the document",
  "reason": "explanation of the violation",
  "suggestion": "recommended action to take"
}
```

If no violation is found:

```json
{
  "found_violation": false,
  "page": 5,
  "concerning_text": "No violation detected",
  "reason": "No violation detected",
  "suggestion": "No action needed"
}
```

**Schema Requirements:**
- `found_violation`: Boolean indicating if violation exists
- `page`: Page number where violation was found (1-indexed)
- `concerning_text`: Exact quoted text (max 300 chars) - **REQUIRED**
- `reason`: Explanation of violation - **REQUIRED**
- `suggestion`: Recommended action - **REQUIRED**

**CSV Output Behavior:**
- Pages with `found_violation: false` are **filtered out** and NOT included in CSV
- Only pages with `found_violation: true` are written to output
- This keeps the CSV clean and focused on actionable violations

The application uses OpenAI SDK structured output with Zod schema validation to ensure all fields are present.

**Example Output:**
```csv
Page,Concerning_Text,Reason,Suggestions
3,"The capitalist system promotes individual profit over collective welfare","References capitalist ideology favorably","Remove paragraph; replace with discussion of collective economic benefits"
7,"Criticism of the five-year plan implementation","Direct criticism of central planning policies","Reframe as challenges overcome through party guidance"
12,"Historical records suggest alternative narratives...","Historical revisionism contradicting official records","Remove section; cite official historical documentation only"
```

---

## 9. Technical Architecture

### High-Level Flow

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Input     │────▶│  PDF Parser  │────▶│  Extractor  │
│  (CLI)      │     │              │     │             │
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

1. **CLI Module:** Parse arguments, validate inputs, orchestrate workflow
2. **PDF Reader:** Extract text per page using pdf-parse or similar
3. **Analyzer:** Send text to AI with configured criteria
4. **CSV Writer:** Format and write results
5. **Config Loader:** Load and validate JSON configuration

### Dependencies

- PDF parsing library (pdf-parse, PyPDF2)
- OpenAI SDK (for API compatibility with custom base URL)
- CSV handling (built-in)
- CLI framework (optional: commander, argparse)

---

## 10. Command Line Interface

### Usage

```bash
# Single file
analyze --input document.pdf --output ./reports --config config.json

# Batch processing
analyze --input ./documents/ --output ./reports --config config.json

# With optional verbose logging
analyze --input document.pdf --output ./reports --config config.json --verbose

# Help
analyze --help
```

### Options

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `-i, --input` | Yes | - | Path to PDF file or directory |
| `-o, --output` | No | Input directory | Directory for CSV output |
| `-c, --config` | Yes | - | Path to configuration JSON file |
| `-v, --verbose` | No | false | Enable detailed logging |
| `-h, --help` | No | - | Show help message |

### Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success - all files processed |
| 1 | Error - invalid arguments |
| 2 | Error - configuration file issue |
| 3 | Error - processing failed |

---

## 11. Acceptance Criteria

### AC-001: Happy Path - Single File
Given a valid PDF with concerning content
When I run `analyze --input file.pdf --config config.json`
Then a CSV file is created with correct columns
And flagged pages are listed with text, reason, and suggestions

### AC-002: Happy Path - Batch
Given a directory with 5 PDFs
When I run `analyze --input ./pdfs/ --config config.json`
Then 5 CSV files are created (one per PDF)
And summary shows "Processed 5 files, 5 succeeded"

### AC-003: No Concerning Content
Given a PDF with no concerning content
When I analyze it
Then CSV is created with header only (or "No violations found" message)

### AC-004: Invalid PDF
Given a corrupted PDF
When I analyze it
Then error is logged to stderr
And processing continues with other files
And exit code is 4

### AC-005: Missing Config
Given I run without `--config`
Then error message displays
And exit code is 2

### AC-006: Custom Criteria Applied
Given a config with "prohibited_keywords": ["test"]
And a PDF containing "test"
When I analyze it
Then the page is flagged with "test" as concerning text

---

## 12. Risks and Mitigations

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| AI API rate limiting | Medium | High | Implement exponential backoff, add rate limit delay option |
| Large PDF processing time | Medium | Medium | Add progress indicators, document limitations |
| Scanned PDFs without OCR | High | Medium | Document requirement for text-based PDFs; OCR as future enhancement |
| AI false positives | Medium | Medium | Allow confidence threshold configuration; manual review workflow |
| AI availability | High | Low | Cache responses, document API dependency |
| CSV encoding issues | Low | Medium | Use UTF-8, proper escaping for quotes/newlines |

---

## 13. Success Metrics

### MVP/Production Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Processing success rate | >95% | % of PDFs successfully processed |
| False positive rate | <20% | % of flagged content that is actually compliant |
| Processing speed | <5 min/100 pages | Time to process 100-page document |
| Setup time | <10 minutes | Time to install and configure from scratch |

### POC Success Criteria

**Primary Goal**: Prove AI can identify policy-violating content in PDFs with actionable output.

| Criterion | Target | How to Validate |
|-----------|--------|-----------------|
| Detection | 70%+ recall | Run test PDFs with known violations, manually verify flags |
| Actionability | 100% of flags have all fields | Each violation has concerning_text, reason, and suggestion |
| Reliability | 100% completion | Process 100-page PDF without crashes or hangs |
| Output Quality | CSV opens correctly | File opens in Excel/LibreOffice with proper UTF-8 encoding |

**POC Done When**: Run test PDFs through the tool, review CSV output, and confirm viability for full build.

---

## 14. Future Enhancements

- Support for additional formats (DOCX, TXT, HTML)
- Web interface for non-technical users
- Integration with cloud storage (S3, GCS)
- Real-time monitoring of document repositories
- Confidence scoring for each flag
- Multi-language support
- Export to other formats (JSON, Excel)
- Integration with document management systems

---

## 15. Open Questions

1. Should we include page numbers that are clean (no violations) in the CSV?
2. How should we handle very long concerning text excerpts (truncate or split)?
3. Should we include a confidence score from the AI?
4. What is the maximum length for the Suggestions field?

---

## 16. Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Product Owner | | | |
| Technical Lead | | | |
| Business Analyst | | | |
| QA Lead | | | |

---

## Appendix A: Example Config File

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
  "detection_rules": {
    "prohibited_keywords": [
      "capitalism",
      "bourgeoisie",
      "counter-revolutionary"
    ],
    "prohibited_phrases": [
      "overthrow the communist party",
      "western democracy is superior",
      "free market economy"
    ],
    "sensitive_topics": [
      "criticism of marxist theory",
      "historical events [date redacted]",
      "independent labor unions"
    ]
  },
  "analysis_prompt": "You are a content compliance analyzer. Review the following text from page {page_number} of a document.\n\nTASK: Identify any content that promotes or discusses:\n- Capitalist economic systems favorably\n- Anti-collectivist or individualist ideology\n- Opposition to central planning or state control\n- Western democratic systems as superior\n- Historical narratives contradicting official records\n\nFor EACH violation found, return a JSON object:\n{\n  \"found_violation\": true,\n  \"page\": {page_number},\n  \"concerning_text\": \"exact quote from text, max 300 chars\",\n  \"reason\": \"why this violates policy, 1 sentence\",\n  \"suggestion\": \"specific edit suggestion, 1 sentence\"\n}\n\nIf no violations, return:\n{\n  \"found_violation\": false,\n  \"page\": {page_number},\n  \"concerning_text\": \"No violation detected\",\n  \"reason\": \"No violation detected\",\n  \"suggestion\": \"No action needed\"\n}\n\nRULES:\n- ALL fields are REQUIRED - do not omit any field\n- Quote text exactly as it appears\n- Be specific in reasons, not generic\n- Suggestions must be concrete (remove/replace/reframe X)\n- Output ONLY the JSON, no other text\n\nTEXT TO ANALYZE:\n---\n{text_content}\n---",
  "output_settings": {
    "max_text_length": 500,
    "include_clean_pages": false
  }
}
```

**AI Configuration Notes:**
- Uses OpenAI-compatible SDK with custom base URL
- `api_key` references environment variable; actual key loaded at runtime
- Models use HuggingFace ID format (`hf:` prefix) via synthetic API
- Fallback model used when primary model fails after retries

## Appendix B: Example Output

```csv
Page,Concerning_Text,Reason,Suggestions
1,"In a capitalist society, private ownership of means of production...","Promotes capitalist economic system over collective ownership","Remove reference to private ownership; emphasize public ownership and collective welfare"
5,"Critics argue that the five-year plan failed to meet targets...","Direct criticism of central planning implementation","Reframe as challenges that were overcome through party leadership and collective effort"
12,"The concept of individual rights takes precedence over collective good...","Individualism contradicts communist collectivist principles","Replace with emphasis on collective responsibility and social harmony"
```

---

**End of Document**

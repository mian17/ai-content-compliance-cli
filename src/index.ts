import * as fs from 'fs/promises';
import * as path from 'path';
import { loadConfig } from './config.js';
import { extractPagesFromPDF, isPDF } from './pdf-reader.js';
import { AIAnalyzer } from './analyzer.js';
import { writeCSV, generateOutputPath } from './csv-writer.js';
import type { AnalysisResult, CLIOptions } from './types.js';

export async function analyzeDocument(options: CLIOptions): Promise<void> {
  const verbose = options.verbose || false;
  const language = options.language || 'en';

  // Validate required options
  if (!options.input) {
    throw new Error('Input is required');
  }
  if (!options.config) {
    throw new Error('Config is required');
  }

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
  const analyzer = new AIAnalyzer(config, language);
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

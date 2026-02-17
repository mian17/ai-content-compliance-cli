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
  // Remove .pdf extension (case-insensitive)
  const basename = path.basename(inputFile).replace(/\.pdf$/i, '');
  // Nanosecond timestamp prefix for uniqueness
  const nanoseconds = process.hrtime.bigint().toString();
  return path.join(outputDir, `${nanoseconds}_${basename}_analysis.csv`);
}

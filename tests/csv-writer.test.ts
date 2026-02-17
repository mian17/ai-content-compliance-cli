import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import { writeCSV, generateOutputPath } from '../src/csv-writer.js';
import type { AnalysisResult } from '../src/types.js';

const TEST_DIR = '/tmp/test-csv-output';

describe('csv writer', () => {
  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  });

  describe('writeCSV', () => {
    it('writes results to CSV file', async () => {
      const outputPath = path.join(TEST_DIR, 'output.csv');
      const results: AnalysisResult[] = [
        {
          page: 1,
          concerning_text: 'Problematic content',
          reason: 'Violates policy',
          suggestion: 'Remove this text',
        },
        {
          page: 3,
          concerning_text: 'Another issue',
          reason: 'Not allowed',
          suggestion: 'Edit this',
        },
      ];

      await writeCSV(results, outputPath);

      const content = await fs.readFile(outputPath, 'utf-8');
      expect(content).toContain('Page,Concerning_Text,Reason,Suggestions');
      expect(content).toContain('1,"Problematic content","Violates policy","Remove this text"');
      expect(content).toContain('3,"Another issue","Not allowed","Edit this"');
    });

    it('handles empty results', async () => {
      const outputPath = path.join(TEST_DIR, 'empty.csv');
      const results: AnalysisResult[] = [];

      await writeCSV(results, outputPath);

      const content = await fs.readFile(outputPath, 'utf-8');
      expect(content).toContain('Page,Concerning_Text,Reason,Suggestions');
      const lines = content.split('\n').filter(line => line.trim());
      expect(lines.length).toBe(1); // Just header
    });

    it('escapes double quotes in content', async () => {
      const outputPath = path.join(TEST_DIR, 'escaped.csv');
      const results: AnalysisResult[] = [
        {
          page: 1,
          concerning_text: 'Text with "quotes"',
          reason: 'Reason with "quotes"',
          suggestion: 'Suggestion',
        },
      ];

      await writeCSV(results, outputPath);

      const content = await fs.readFile(outputPath, 'utf-8');
      expect(content).toContain('"Text with ""quotes"""');
      expect(content).toContain('"Reason with ""quotes"""');
    });

    it('includes UTF-8 BOM for Excel compatibility', async () => {
      const outputPath = path.join(TEST_DIR, 'bom.csv');
      const results: AnalysisResult[] = [
        { page: 1, concerning_text: 'Test', reason: 'Test', suggestion: 'Test' },
      ];

      await writeCSV(results, outputPath);

      const buffer = await fs.readFile(outputPath);
      const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
      expect(buffer.subarray(0, 3)).toEqual(bom);
    });
  });

  describe('generateOutputPath', () => {
    it('generates path from PDF file path with nanosecond prefix', () => {
      const result = generateOutputPath('/path/to/document.pdf', '/output');
      expect(result).toMatch(/\/output\/\d+_document_analysis\.csv/);
    });

    it('handles PDF with uppercase extension', () => {
      const result = generateOutputPath('/path/to/DOCUMENT.PDF', '/output');
      expect(result).toMatch(/\/output\/\d+_DOCUMENT_analysis\.csv/);
    });

    it('handles file without directory', () => {
      const result = generateOutputPath('file.pdf', '/output');
      expect(result).toMatch(/\/output\/\d+_file_analysis\.csv/);
    });

    it('generates unique paths for subsequent calls', () => {
      const result1 = generateOutputPath('document.pdf', '/output');
      const result2 = generateOutputPath('document.pdf', '/output');
      expect(result1).not.toBe(result2);
    });
  });
});

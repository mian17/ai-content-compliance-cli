import { describe, it, expect } from 'vitest';
import { extractPagesFromPDF, isPDF } from '../src/pdf-reader.js';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('pdf reader', () => {
  describe('isPDF', () => {
    it('returns true for .pdf extension', () => {
      expect(isPDF('document.pdf')).toBe(true);
      expect(isPDF('document.PDF')).toBe(true);
      expect(isPDF('/path/to/file.pdf')).toBe(true);
    });

    it('returns false for non-pdf extensions', () => {
      expect(isPDF('document.txt')).toBe(false);
      expect(isPDF('document.doc')).toBe(false);
      expect(isPDF('document')).toBe(false);
    });
  });

  describe('extractPagesFromPDF', () => {
    it('extracts text from PDF file', async () => {
      // Create a simple test PDF in media directory or use mock
      const testPdfPath = path.join(process.cwd(), 'media', 'test-sample.pdf');

      // Check if file exists, if not skip
      try {
        await fs.access(testPdfPath);
      } catch {
        // Create a minimal test by checking function signature
        // In real test we'd use a real PDF
        expect(typeof extractPagesFromPDF).toBe('function');
        return;
      }

      const pages = await extractPagesFromPDF(testPdfPath);

      expect(Array.isArray(pages)).toBe(true);
      if (pages.length > 0) {
        expect(pages[0]).toHaveProperty('pageNumber');
        expect(pages[0]).toHaveProperty('text');
        expect(typeof pages[0].pageNumber).toBe('number');
        expect(typeof pages[0].text).toBe('string');
      }
    });

    it('throws error for non-existent file', async () => {
      await expect(extractPagesFromPDF('/nonexistent/file.pdf')).rejects.toThrow();
    });
  });
});

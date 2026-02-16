import * as fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';

export interface PageContent {
  pageNumber: number;
  text: string;
}

export async function extractPagesFromPDF(pdfPath: string): Promise<PageContent[]> {
  // Read file as buffer
  const buffer = await fs.readFile(pdfPath);

  // Create parser instance with file data
  const parser = new PDFParse({
    data: buffer,
  });

  // Get text from all pages
  const textResult = await parser.getText();

  // pdf-parse doesn't give us per-page directly, so we split by form feed
  const pages: PageContent[] = [];
  const pageTexts = textResult.text.split(/\f/); // Form feed character separates pages

  for (let i = 0; i < pageTexts.length; i++) {
    const text = pageTexts[i].trim();
    if (text) {
      pages.push({
        pageNumber: i + 1,
        text: text
      });
    }
  }

  return pages;
}

export function isPDF(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.pdf');
}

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

  // Get text from all pages with page markers
  const textResult = await parser.getText({
    pageJoiner: '---PAGE page_number---'
  });

  // Split by page markers to get individual pages
  const pages: PageContent[] = [];
  const pageMarkerRegex = /---PAGE (\d+)---/;
  const segments = textResult.text.split(pageMarkerRegex);

  // segments[0] is text before first marker, then alternating: text, pageNum, text, pageNum...
  for (let i = 1; i < segments.length; i += 2) {
    const pageNum = parseInt(segments[i], 10);
    const text = segments[i + 1]?.trim() || '';
    if (text) {
      pages.push({
        pageNumber: pageNum,
        text: text
      });
    }
  }

  // Handle case where no markers were found (single page)
  if (pages.length === 0 && textResult.text.trim()) {
    pages.push({
      pageNumber: 1,
      text: textResult.text.trim()
    });
  }

  return pages;
}

export function isPDF(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.pdf');
}

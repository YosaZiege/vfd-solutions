import { readFile } from 'fs/promises';

export interface ProcessedElement {
  type: 'text' | 'image' | 'table' | 'diagram';
  content: string;
  pageNumber: number;
  metadata?: {
    coordinates?: number[];
    isImage?: boolean;
    imageDescription?: string;
    hasTable?: boolean;
    hasDiagram?: boolean;
  };
}

export async function processPdfWithUnstructured(
  pdfFilePath: string,
  fileName?: string
): Promise<ProcessedElement[]> {
  const apiKey = process.env.UNSTRUCTURED_API_KEY;
  if (!apiKey) throw new Error('UNSTRUCTURED_API_KEY is missing in environment');

  const pdfBuffer = await readFile(pdfFilePath);

  const form = new FormData();
  const fname = fileName || pdfFilePath.split('/').pop() || 'document.pdf';
  const ab = pdfBuffer.buffer.slice(
    pdfBuffer.byteOffset,
    pdfBuffer.byteOffset + pdfBuffer.byteLength
  );
  const file = new File([ab], fname, { type: 'application/pdf' });
  form.append('files', file);

  const url = 'https://api.unstructuredapp.io/general/v0/general';

  const params = new URLSearchParams({
    strategy: 'hi_res',
    skip_intra_page_tables: 'false',
    extract_image_block_types: 'Image,Table'
  });

  const res = await fetch(`${url}?${params.toString()}`, {
    method: 'POST',
    headers: {
      'unstructured-api-key': apiKey,
    },
    body: form as any,
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Unstructured API failed: ${res.status} ${txt}`);
  }

  const data: unknown = await res.json();
  const elements: ProcessedElement[] = [];
  const arr = (data as { elements?: unknown }).elements;
  if (Array.isArray(arr)) {
    for (const e of arr) {
      const element = e as {
        type?: string;
        text?: string;
        metadata?: { page_number?: number; coordinates?: number[] };
      };
      const pageNumber = element.metadata?.page_number || 1;
      if (
        element.type === 'NarrativeText' ||
        element.type === 'Title' ||
        element.type === 'ListItem'
      ) {
        elements.push({
          type: 'text',
          content: element.text || '',
          pageNumber,
          metadata: { coordinates: element.metadata?.coordinates },
        });
      }
      if (element.type === 'Image') {
        elements.push({
          type: 'image',
          content: element.text || 'Technical image/diagram',
          pageNumber,
          metadata: {
            isImage: true,
            imageDescription: element.text || 'Image content',
            coordinates: element.metadata?.coordinates,
          },
        });
      }
      if (element.type === 'Table') {
        elements.push({
          type: 'table',
          content: element.text || 'Table',
          pageNumber,
          metadata: {
            hasTable: true,
            coordinates: element.metadata?.coordinates,
          },
        });
      }
    }
  }

  return elements;
}

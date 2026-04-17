import { ProcessedElement } from './unstructuredProcessor';

export interface AdvancedChunk {
  text: string;
  pageNumber: number;
  sectionTitle?: string;
  chunkIndex: number;
  totalChunks: number;
  hasImage: boolean;
  hasTable: boolean;
  contentType: 'text-only' | 'text-with-image' | 'image-description';
}

export function chunkMixedContent(
  elements: ProcessedElement[],
  chunkSize: number = 1000,
  contextWindow: number = 200
): AdvancedChunk[] {
  const chunks: AdvancedChunk[] = [];
  let currentWords: string[] = [];
  let currentPageNumber = 1;
  let hasImageInChunk = false;
  let hasTableInChunk = false;

  for (const element of elements) {
    currentPageNumber = element.pageNumber;
    if (element.type === 'image' || element.type === 'table') {
      if (currentWords.length > 0) {
        chunks.push({
          text: currentWords.join(' '),
          pageNumber: currentPageNumber,
          chunkIndex: chunks.length,
          totalChunks: 0,
          hasImage: hasImageInChunk,
          hasTable: hasTableInChunk,
          contentType: hasImageInChunk || hasTableInChunk ? 'text-with-image' : 'text-only',
        });
        currentWords = [];
        hasImageInChunk = false;
        hasTableInChunk = false;
      }
      chunks.push({
        text: `[${element.type.toUpperCase()}] ${element.content}`,
        pageNumber: currentPageNumber,
        chunkIndex: chunks.length,
        totalChunks: 0,
        hasImage: element.type === 'image',
        hasTable: element.type === 'table',
        contentType: 'image-description',
      });
      continue;
    }
    if (element.type === 'text') {
      const words = element.content.split(/\s+/).filter(Boolean);
      currentWords.push(...words);
      const estimatedTokens = Math.ceil(currentWords.length * 1.3);
      if (estimatedTokens >= chunkSize && currentWords.length > 0) {
        chunks.push({
          text: currentWords.join(' '),
          pageNumber: currentPageNumber,
          chunkIndex: chunks.length,
          totalChunks: 0,
          hasImage: hasImageInChunk,
          hasTable: hasTableInChunk,
          contentType: hasImageInChunk || hasTableInChunk ? 'text-with-image' : 'text-only',
        });
        const keep = Math.ceil(contextWindow / 1.3);
        currentWords = currentWords.slice(-keep);
        hasImageInChunk = false;
        hasTableInChunk = false;
      }
    }
  }

  if (currentWords.length > 0) {
    chunks.push({
      text: currentWords.join(' '),
      pageNumber: currentPageNumber,
      chunkIndex: chunks.length,
      totalChunks: 0,
      hasImage: hasImageInChunk,
      hasTable: hasTableInChunk,
      contentType: hasImageInChunk || hasTableInChunk ? 'text-with-image' : 'text-only',
    });
  }

  const total = chunks.length;
  for (const c of chunks) c.totalChunks = total;
  return chunks;
}

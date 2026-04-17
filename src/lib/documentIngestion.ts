// Document Ingestion Service
// Handles PDF splitting, Unstructured API processing, chunking, and embedding generation

import { PDFDocument } from 'pdf-lib';
import axios from 'axios';
import FormData from 'form-data';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';

const UNSTRUCTURED_API_KEY = process.env.UNSTRUCTURED_API_KEY;
const UNSTRUCTURED_TIMEOUT_MS = process.env.UNSTRUCTURED_TIMEOUT_MS
  ? Number(process.env.UNSTRUCTURED_TIMEOUT_MS)
  : 300000;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  throw new Error('Missing Supabase environment variables');
}

if (!UNSTRUCTURED_API_KEY) {
  throw new Error('Missing UNSTRUCTURED_API_KEY');
}

if (!OPENAI_API_KEY) {
  throw new Error('Missing OPENAI_API_KEY');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

interface ProcessedElement {
  type: 'text' | 'image' | 'table';
  content: string;
  pageNumber: number;
}

interface SemanticChunk {
  text: string;
  pageNumber: number;
  chunkIndex: number;
  totalChunks: number;
  hasImage: boolean;
  hasTable: boolean;
  contentType: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Get PDF page count using pdf-lib
 */
export async function getPdfPageCount(pdfBuffer: Buffer): Promise<number> {
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  return pdfDoc.getPageCount();
}

/**
 * Create a PDF buffer that contains only pages [startPage..endPage] (1-indexed)
 */
export async function createPdfChunk(
  pdfBuffer: Buffer,
  startPage: number,
  endPage: number
): Promise<Buffer> {
  const srcPdf = await PDFDocument.load(pdfBuffer);
  const outPdf = await PDFDocument.create();

  const zeroBasedStart = startPage - 1;
  const zeroBasedEnd = Math.min(endPage - 1, srcPdf.getPageCount() - 1);
  const pagesToCopy: number[] = [];
  
  for (let i = zeroBasedStart; i <= zeroBasedEnd; i++) {
    pagesToCopy.push(i);
  }

  const copiedPages = await outPdf.copyPages(srcPdf, pagesToCopy);
  for (const p of copiedPages) {
    outPdf.addPage(p);
  }

  const chunkBytes = await outPdf.save();
  return Buffer.from(chunkBytes);
}

/**
 * Upload a PDF chunk buffer to Unstructured and return its parsed elements
 */
export async function processPdfChunkWithUnstructured(
  chunkBuffer: Buffer,
  chunkName: string,
  strategy: 'hi_res' | 'fast' = 'hi_res'
): Promise<ProcessedElement[]> {
  const form = new FormData();
  form.append('files', chunkBuffer, {
    filename: chunkName,
    contentType: 'application/pdf',
  });

  form.append('strategy', strategy);
  form.append('skip_intra_page_tables', 'false');

  const url = 'https://api.unstructuredapp.io/general/v0/general';

  const axiosConfig = {
    headers: {
      'unstructured-api-key': UNSTRUCTURED_API_KEY,
      ...form.getHeaders(),
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    timeout: UNSTRUCTURED_TIMEOUT_MS,
  };

  const maxAttempts = 3;
  let lastErr: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await axios.post(url, form, axiosConfig);
      const data = resp.data;
      const arr = Array.isArray(data)
        ? data
        : data && Array.isArray(data.elements)
        ? data.elements
        : [];

      const out: ProcessedElement[] = [];
      for (const e of arr) {
        const pageNumber = e?.metadata?.page_number || 1;
        if (
          e?.type === 'NarrativeText' ||
          e?.type === 'Title' ||
          e?.type === 'ListItem'
        ) {
          out.push({ type: 'text', content: e?.text || '', pageNumber });
        } else if (e?.type === 'Image') {
          out.push({
            type: 'image',
            content: e?.text || 'Technical image/diagram',
            pageNumber,
          });
        } else if (e?.type === 'Table') {
          out.push({ type: 'table', content: e?.text || 'Table', pageNumber });
        }
      }

      return out;
    } catch (err: any) {
      lastErr = err;

      if (err.response) {
        const body =
          typeof err.response.data === 'string'
            ? err.response.data
            : JSON.stringify(err.response.data);
        console.warn(`[DocumentIngestion] API Error ${err.response.status}: ${body.slice(0, 1000)}`);
      } else {
        console.warn(`[DocumentIngestion] Error: ${err.message}`);
      }

      if (attempt < maxAttempts) {
        const backoff = Math.min(10000, attempt * 1500);
        await sleep(backoff);
      }
    }
  }

  throw new Error(
    `Failed to process chunk after ${maxAttempts} attempts: ${lastErr?.message}`
  );
}

/**
 * Split PDF into chunks and process each with Unstructured
 */
export async function splitAndProcessPdf(
  pdfBuffer: Buffer,
  pagesPerChunk: number = 10,
  strategy: 'hi_res' | 'fast' = 'fast',
  onProgress?: (current: number, total: number) => void
): Promise<ProcessedElement[]> {
  const pageCount = await getPdfPageCount(pdfBuffer);
  const chunkCount = Math.ceil(pageCount / pagesPerChunk);
  const allElements: ProcessedElement[] = [];

  for (let chunkIdx = 0; chunkIdx < chunkCount; chunkIdx++) {
    const startPage = chunkIdx * pagesPerChunk + 1;
    const endPage = Math.min((chunkIdx + 1) * pagesPerChunk, pageCount);

    if (onProgress) {
      onProgress(chunkIdx + 1, chunkCount);
    }

    const chunkBuffer = await createPdfChunk(pdfBuffer, startPage, endPage);
    const chunkName = `chunk_${chunkIdx + 1}_p${startPage}-${endPage}.pdf`;

    const elements = await processPdfChunkWithUnstructured(
      chunkBuffer,
      chunkName,
      strategy
    );

    // Adjust page numbers if they're relative to chunk
    if (elements && elements.length) {
      const minPg = Math.min(
        ...elements.map((e) => e.pageNumber || Number.MAX_SAFE_INTEGER)
      );
      if (minPg === 1 && startPage > 1) {
        for (const e of elements) {
          e.pageNumber = (e.pageNumber || 1) + startPage - 1;
        }
      }
    }

    allElements.push(...elements);

    if (chunkIdx < chunkCount - 1) {
      await sleep(1000); // Rate limiting
    }
  }

  return allElements;
}

/**
 * Create semantic chunks from mixed elements
 */
export function chunkMixedContent(
  elements: ProcessedElement[],
  chunkSize: number = 1000,
  contextWindow: number = 200
): SemanticChunk[] {
  const chunks: Array<{
    text: string;
    pageNumber: number;
    hasImage: boolean;
    hasTable: boolean;
    contentType: string;
  }> = [];
  
  let words: string[] = [];
  let currentPage = 1;
  let hasImage = false;
  let hasTable = false;

  for (const el of elements) {
    currentPage = el.pageNumber;
    if (el.type === 'image' || el.type === 'table') {
      if (words.length) {
        chunks.push({
          text: words.join(' '),
          pageNumber: currentPage,
          hasImage,
          hasTable,
          contentType: hasImage || hasTable ? 'text-with-image' : 'text-only',
        });
        words = [];
        hasImage = false;
        hasTable = false;
      }
      chunks.push({
        text: `[${el.type.toUpperCase()}] ${el.content}`,
        pageNumber: currentPage,
        hasImage: el.type === 'image',
        hasTable: el.type === 'table',
        contentType: 'image-description',
      });
      continue;
    }
    if (el.type === 'text') {
      const w = (el.content || '').split(/\s+/).filter(Boolean);
      words.push(...w);
      const estTokens = Math.ceil(words.length * 1.3);
      if (estTokens >= chunkSize && words.length) {
        chunks.push({
          text: words.join(' '),
          pageNumber: currentPage,
          hasImage,
          hasTable,
          contentType: hasImage || hasTable ? 'text-with-image' : 'text-only',
        });
        const keep = Math.ceil(contextWindow / 1.3);
        words = words.slice(-keep);
        hasImage = false;
        hasTable = false;
      }
    }
  }
  
  if (words.length) {
    chunks.push({
      text: words.join(' '),
      pageNumber: currentPage,
      hasImage,
      hasTable,
      contentType: hasImage || hasTable ? 'text-with-image' : 'text-only',
    });
  }

  const total = chunks.length;
  return chunks.map((c, i) => ({
    text: c.text,
    pageNumber: c.pageNumber,
    chunkIndex: i,
    totalChunks: total,
    hasImage: c.hasImage,
    hasTable: c.hasTable,
    contentType: c.contentType || 'text-only',
  }));
}

/**
 * Generate embeddings for list of texts using OpenAI in batches
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (!texts || texts.length === 0) return [];

  const resp = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
  });
  
  return resp.data.map((d) => d.embedding);
}

/**
 * Insert chunks into Supabase in batches
 */
export async function upsertChunks(
  contentItemId: string,
  chunks: SemanticChunk[],
  embeddings: number[][],
  batchSize: number = 50
): Promise<void> {
  if (chunks.length !== embeddings.length) {
    throw new Error('Chunks and embeddings length mismatch');
  }

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchEmb = embeddings.slice(i, i + batchSize);
    const rows = batch.map((c, idx) => ({
      content_item_id: contentItemId,
      chunk_text: c.text,
      embedding: batchEmb[idx],
      page_number: c.pageNumber,
      section_title: null,
      chunk_index: c.chunkIndex,
      total_chunks: c.totalChunks,
      has_image: !!c.hasImage,
      has_table: !!c.hasTable,
      content_type: c.contentType || 'text-only',
    }));

    const { error } = await supabase.from('document_chunks').insert(rows);
    if (error) throw error;
  }
}

/**
 * Main ingestion function
 */
export async function ingestDocument(
  pdfBuffer: Buffer,
  contentItemId: string,
  options: {
    pagesPerChunk?: number;
    strategy?: 'hi_res' | 'fast';
    onProgress?: (stage: string, current?: number, total?: number) => void;
  } = {}
): Promise<{
  elementsCount: number;
  chunksCount: number;
  embeddingsCount: number;
}> {
  const { pagesPerChunk = 10, strategy = 'fast', onProgress } = options;

  try {
    // Phase 1: Split and process PDF
    if (onProgress) onProgress('Splitting and processing PDF...');
    const allElements = await splitAndProcessPdf(
      pdfBuffer,
      pagesPerChunk,
      strategy,
      (current, total) => {
        if (onProgress) onProgress('Processing chunks', current, total);
      }
    );

    // Phase 2: Create semantic chunks
    if (onProgress) onProgress('Creating semantic chunks...');
    const semanticChunks = chunkMixedContent(allElements);

    // Phase 3: Generate embeddings
    if (onProgress) onProgress('Generating embeddings...');
    const embeddings: number[][] = [];
    const embeddingBatchSize = 50;

    for (let i = 0; i < semanticChunks.length; i += embeddingBatchSize) {
      const batch = semanticChunks.slice(i, i + embeddingBatchSize).map((c) => c.text);
      const embs = await embedTexts(batch);
      embeddings.push(...embs);
      
      if (onProgress) {
        onProgress(
          'Generating embeddings',
          Math.min(i + embeddingBatchSize, semanticChunks.length),
          semanticChunks.length
        );
      }
      
      if (i + embeddingBatchSize < semanticChunks.length) {
        await sleep(500);
      }
    }

    // Phase 4: Store in database
    if (onProgress) onProgress('Storing in database...');
    await upsertChunks(contentItemId, semanticChunks, embeddings);

    if (onProgress) onProgress('Complete!');

    return {
      elementsCount: allElements.length,
      chunksCount: semanticChunks.length,
      embeddingsCount: embeddings.length,
    };
  } catch (error) {
    console.error('[DocumentIngestion] Ingestion error:', error);
    throw error;
  }
}

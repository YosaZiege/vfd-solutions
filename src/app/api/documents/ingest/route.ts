import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 300;

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export async function POST(request: NextRequest) {
  if (DEV_MODE) {
    await new Promise(r => setTimeout(r, 800));
    return NextResponse.json({
      success: true,
      message: 'Document ingested successfully (demo mode)',
      result: { chunksCreated: 12, pagesProcessed: 24 },
    });
  }

  const { ingestDocument } = await import('@/lib/documentIngestion');

  try {
    console.log('[Ingest] API called');
    
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const contentItemId = formData.get('contentItemId') as string;
    const pagesPerChunk = formData.get('pagesPerChunk') as string;
    const strategy = formData.get('strategy') as 'hi_res' | 'fast' | null;

    console.log('[Ingest] Request params:', { 
      fileName: file?.name, 
      contentItemId, 
      pagesPerChunk, 
      strategy 
    });

    if (!file) {
      console.error('[Ingest] No file provided');
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (!contentItemId) {
      console.error('[Ingest] No content item ID provided');
      return NextResponse.json(
        { error: 'No content item ID provided' },
        { status: 400 }
      );
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      console.error('[Ingest] Invalid file type:', file.type);
      return NextResponse.json(
        { error: 'Only PDF files are supported' },
        { status: 400 }
      );
    }

    console.log('[Ingest] Converting file to buffer');
    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log('[Ingest] Buffer created, size:', buffer.length, 'bytes');

    console.log('[Ingest] Starting document ingestion');
    // Process the document
    const result = await ingestDocument(buffer, contentItemId, {
      pagesPerChunk: pagesPerChunk ? parseInt(pagesPerChunk, 10) : 10,
      strategy: strategy || 'fast',
    });

    console.log('[Ingest] Ingestion completed:', result);
    return NextResponse.json({
      success: true,
      message: 'Document ingested successfully',
      result,
    });
  } catch (error: any) {
    console.error('[Ingest] Document ingestion error:', error);
    console.error('[Ingest] Error stack:', error.stack);
    
    // Provide more specific error messages
    let errorMessage = error.message || 'Unknown error';
    let errorDetails = error.message;
    
    if (error.message?.includes('timeout')) {
      errorMessage = 'Document processing timed out';
      errorDetails = 'The document is too large or the processing service is slow. Try a smaller document or contact support.';
    } else if (error.message?.includes('API')) {
      errorMessage = 'External API error';
      errorDetails = 'Failed to connect to document processing service. Please try again later.';
    } else if (error.message?.includes('memory')) {
      errorMessage = 'Out of memory';
      errorDetails = 'Document is too large to process. Please try a smaller file.';
    }
    
    return NextResponse.json(
      {
        error: errorMessage,
        details: errorDetails,
      },
      { status: 500 }
    );
  }
}

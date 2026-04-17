import { NextRequest, NextResponse } from 'next/server';
import { RagAssistant } from '@/lib/ragAssistant';
import { cleanMarkdownArtifacts } from '@/lib/messageParser';

// Configure route for longer execution time (max 60s on Vercel Pro, 10s on Hobby)
export const maxDuration = 60; // Maximum execution time in seconds
export const dynamic = 'force-dynamic'; // Ensure dynamic rendering

export async function POST(request: NextRequest) {
  try {
    const { message } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    // Validate API keys
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error('[ChatAPI] OPENAI_API_KEY is not set in environment variables');
      return NextResponse.json(
        { error: 'API configuration error. Please contact support.' },
        { status: 500 }
      );
    }

    const assistant = new RagAssistant(apiKey);
    
    // Process with timeout (50 seconds for Vercel serverless function limit)
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout - query took too long to process')), 50000);
    });
    
    console.log('[ChatAPI] Processing query:', message.substring(0, 100) + '...');
    const startTime = Date.now();
    
    const response = await Promise.race([
      assistant.processQuery(message),
      timeoutPromise
    ]);
    
    console.log(`[ChatAPI] Query processed in ${Date.now() - startTime}ms`);
    
    // Clean markdown artifacts from the response
    if (response.answer) {
      response.answer = cleanMarkdownArtifacts(response.answer);
    }

    // Log for debugging
    console.log('[ChatAPI] Response generated:', {
      hasAnswer: !!response.answer,
      confidence: response.confidence,
      sourcesCount: response.sources?.length || 0
    });

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[ChatAPI] Error:', error);
    
    // Handle specific error types
    if (error.message?.includes('timeout')) {
      return NextResponse.json(
        { error: 'The query is taking longer than expected. Try asking a more specific question or breaking it into smaller parts.' },
        { status: 408 }
      );
    }
    
    if (error.message?.includes('rate limit')) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.' },
        { status: 429 }
      );
    }
    
    if (error.message?.includes('API key')) {
      return NextResponse.json(
        { error: 'API configuration error. Please contact support.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to generate response. Please try again.' },
      { status: 500 }
    );
  }
}

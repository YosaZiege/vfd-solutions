import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface EmbeddingService {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

/**
 * OpenAI Embedding Service using text-embedding-3-small (1536 dimensions)
 * This matches our Supabase schema: vector(1536)
 */
export class OpenAIEmbeddingService implements EmbeddingService {
  private model = 'text-embedding-3-small';

  async embed(text: string): Promise<number[]> {
    const embeddings = await this.embedBatch([text]);
    return embeddings[0];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    try {
      if (!process.env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is not set in environment variables');
      }

      const response = await openai.embeddings.create({
        model: this.model,
        input: texts,
      });

      return response.data.map(item => item.embedding);
    } catch (error: any) {
      console.error('[EmbeddingService] Error generating embeddings:', error);
      
      if (error.message?.includes('API key')) {
        throw new Error('OpenAI API key is invalid or missing. Please check your OPENAI_API_KEY environment variable.');
      }
      
      throw new Error(`Failed to generate embeddings: ${error.message || 'Unknown error'}`);
    }
  }
}

// Export singleton instance
export const embeddingService = new OpenAIEmbeddingService();


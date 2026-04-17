import OpenAI from 'openai';
import type { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';

/**
 * OpenAI API client for text generation using GPT-4o-mini model
 */
export class OpenAIClient {
  private client: OpenAI;
  private model: string;
  private defaultTemperature = 0.3;
  private defaultMaxTokens = 1200; // Reduced for faster responses

  constructor(options: { apiKey?: string; model: string }) {
    this.client = new OpenAI({
      apiKey: options.apiKey || process.env.OPENAI_API_KEY,
      timeout: 45000, // 45 second timeout for API calls
      maxRetries: 1, // Retry once on failure
    });
    this.model = options.model;
  }

  /**
   * Generate a response from the model
   * @param prompt - The prompt to send to the model
   * @param options - Optional parameters
   * @returns The model's generated response
   */
  async generateText(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
  }): Promise<string> {
    try {
      const temperature = options?.temperature || this.defaultTemperature;
      const maxTokens = options?.maxTokens || this.defaultMaxTokens;
      
      console.log('[OpenAI] Calling API with GPT-4o-mini model');
      
      // Use chat completion with GPT-4o-mini
      const chatCompletion = await this.client.chat.completions.create({
        model: this.model,
        messages: [{
          role: "user",
          content: prompt,
        }],
        temperature: temperature,
        max_tokens: maxTokens,
      });
      
      const response = chatCompletion.choices[0].message.content?.trim() || '';
      console.log('[OpenAI] Response received, length:', response.length);
      return response;
    } catch (error: any) {
      console.error('[OpenAI] Error calling API:', error);
      console.error('[OpenAI] Error details:', error.message || error);
      
      // Provide more specific error messages
      if (error.message?.includes('timeout') || error.message?.includes('ETIMEDOUT')) {
        throw new Error('OpenAI API request timed out. Please try again.');
      } else if (error.message?.includes('401') || error.message?.includes('unauthorized')) {
        throw new Error('Invalid API key. Please check your OpenAI API key in environment variables.');
      } else if (error.message?.includes('rate limit')) {
        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
      } else if (error.message?.includes('insufficient_quota')) {
        throw new Error('OpenAI account has insufficient quota. Please check your billing.');
      }
      
      throw new Error('Failed to generate text from OpenAI API');
    }
  }

  /**
   * Generate a response using agentic approach with function calling
   * @param messages - The conversation messages
   * @param tools - Available tools/functions the agent can use
   * @param options - Optional parameters
   * @returns The model's response with potential tool calls
   */
  async generateWithTools(
    messages: ChatCompletionMessageParam[],
    tools: ChatCompletionTool[],
    options?: {
      temperature?: number;
      maxTokens?: number;
    }
  ) {
    try {
      const temperature = options?.temperature || this.defaultTemperature;
      const maxTokens = options?.maxTokens || this.defaultMaxTokens;
      
      console.log('[OpenAI] Calling API with tools using GPT-4o-mini');
      
      const chatCompletion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        tools,
        tool_choice: 'auto', // Let the model decide when to use tools
        temperature,
        max_tokens: maxTokens,
      });
      
      console.log('[OpenAI] Response with tools received');
      return chatCompletion;
    } catch (error: any) {
      console.error('[OpenAI] Error calling API with tools:', error);
      console.error('[OpenAI] Error details:', error.message || error);
      
      // Provide more specific error messages
      if (error.message?.includes('timeout') || error.message?.includes('ETIMEDOUT')) {
        throw new Error('OpenAI API request timed out. Please try again.');
      } else if (error.message?.includes('401') || error.message?.includes('unauthorized')) {
        throw new Error('Invalid API key. Please check your OpenAI API key in environment variables.');
      } else if (error.message?.includes('rate limit')) {
        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
      } else if (error.message?.includes('insufficient_quota')) {
        throw new Error('OpenAI account has insufficient quota. Please check your billing.');
      }
      
      throw new Error('Failed to generate text from OpenAI API');
    }
  }
}

// Default client instance using GPT-4o-mini model
export const createOpenAIClient = (apiKey?: string) => {
  return new OpenAIClient({
    apiKey,
    model: 'gpt-4o-mini',
  });
};

import { createOpenAIClient } from "./openaiClient";
import {
  searchContentByText,
  buildContextFromResults,
  ContentSearchResult,
} from "./vectorSearch";
import { searchWeb, formatWebSearchResults } from "./webSearchService";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";

// Type for a structured response from the assistant
export interface AssistantResponse {
  answer: string;
  sources?: Array<{
    title: string;
    id: string;
    url?: string; // For web search sources
  }>;
  confidence?: number;
}

// Define the search tool that the agent can use
const searchTool: ChatCompletionTool = {
  type: "function",
  function: {
    name: "search_documentation",
    description:
      "Search through specialized electrical engineering documentation and technical knowledge base. Find information about: electrical power systems, distribution networks, motor control systems, VFDs, PLCs and automation, transformers and switchgear, circuit breakers and protection, electrical codes (NEC/IEC), wiring diagrams, troubleshooting procedures, equipment specifications, installation guides, and maintenance procedures. Use this for company-specific electrical technical information.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "The search query to find relevant electrical documentation. Should be specific and include electrical terms, equipment models, error codes, or technical specifications.",
        },
        max_results: {
          type: "number",
          description: "Maximum number of results to return (default: 6)",
          default: 6,
        },
      },
      required: ["query"],
    },
  },
};

// Define the web search tool for accessing real-time information
const webSearchTool: ChatCompletionTool = {
  type: "function",
  function: {
    name: "search_web",
    description:
      "Search the web for current electrical engineering information, recent developments, or external resources. Use for: latest electrical codes and standards (NEC 2023/2024, IEC updates), new electrical technologies and equipment, industry best practices, electrical safety updates, manufacturer product information, electrical calculations and formulas, or any electrical topic not in internal documentation. Focus on authoritative electrical engineering sources.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "The web search query focused on electrical engineering topics. Should target electrical codes, standards, equipment, or technical information.",
        },
        max_results: {
          type: "number",
          description: "Maximum number of web results to return (default: 5)",
          default: 5,
        },
      },
      required: ["query"],
    },
  },
};

/**
 * Detect the language of a given text
 */
function detectLanguage(text: string): string {
  const cleanText = text.toLowerCase().trim();

  // Common French words and patterns
  const frenchPatterns = [
    /\b(le|la|les|un|une|des|je|tu|il|elle|nous|vous|ils|elles)\b/,
    /\b(est|sont|avoir|être|fait|pour|dans|sur|avec|que|qui|quoi)\b/,
    /\b(comment|pourquoi|quand|où|quel|quelle)\b/,
    /\b(bonjour|merci|oui|non|peut|pouvez)\b/,
  ];

  // Common Spanish words
  const spanishPatterns = [
    /\b(el|la|los|las|un|una|yo|tú|él|ella|nosotros|vosotros|ellos|ellas)\b/,
    /\b(es|son|estar|ser|para|con|que|como|cuando|donde|cual)\b/,
    /\b(hola|gracias|sí|no|puede|buenos|días)\b/,
  ];

  // Common Arabic patterns (basic detection)
  const arabicPattern = /[\u0600-\u06FF]/;

  // Count matches
  let frenchCount = 0;
  let spanishCount = 0;

  frenchPatterns.forEach((pattern) => {
    if (pattern.test(cleanText)) frenchCount++;
  });

  spanishPatterns.forEach((pattern) => {
    if (pattern.test(cleanText)) spanishCount++;
  });

  if (arabicPattern.test(cleanText)) return "Arabic";
  if (frenchCount > spanishCount && frenchCount > 0) return "French";
  if (spanishCount > 0) return "Spanish";

  return "English";
}

/**
 * RagAssistant class for handling AI assistant interactions
 * using RAG (Retrieval Augmented Generation) approach with OpenAI GPT-4o-mini
 */
export class RagAssistant {
  private apiKey?: string;
  private client: ReturnType<typeof createOpenAIClient>;

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
    this.client = createOpenAIClient(apiKey);
  }

  /**
   * Process a user question and generate a response using Agentic RAG approach
   * The agent decides when to use the search tool based on the user's question
   *
   * @param question - The user's question
   * @returns Structured response with answer and sources
   */
  async processQuery(question: string): Promise<AssistantResponse> {
    try {
      const language = detectLanguage(question);

      // Step 1: Create initial conversation with system prompt
      const messages: ChatCompletionMessageParam[] = [
        {
          role: "system",
          content: this.createSystemPrompt(language),
        },
        {
          role: "user",
          content: question,
        },
      ];

      // Step 2: Let the agent decide if it needs to search
      console.log(
        "[RAG] Starting agentic RAG - agent will decide if search is needed"
      );
      let completion = await this.client.generateWithTools(
        messages,
        [searchTool, webSearchTool], // Now the agent has both tools available
        {
          temperature: 0.3, // Lower for more focused, technical accuracy
          maxTokens: 1200, // Optimized for balance of detail and speed
        }
      );

      const allSources: ContentSearchResult[] = [];
      const allWebSources: Array<{ title: string; url: string }> = [];
      const maxIterations = 4; // Reduced to 4 for better performance
      let iteration = 0;

      // Step 3: Handle tool calls in a loop (agent might call tools multiple times)
      while (
        completion.choices[0].message.tool_calls &&
        iteration < maxIterations
      ) {
        iteration++;
        const toolCalls = completion.choices[0].message.tool_calls;

        console.log(
          `[RAG] Agent requested ${toolCalls.length} tool call(s) - iteration ${iteration}`
        );

        // Add assistant's message with tool calls to conversation
        messages.push(completion.choices[0].message);

        // Execute tool calls in parallel for better performance
        const toolResults = await Promise.all(
          toolCalls.map(async (toolCall) => {
            if (
              toolCall.type === "function" &&
              toolCall.function.name === "search_documentation"
            ) {
              const args = JSON.parse(toolCall.function.arguments);
              const searchQuery = args.query;
              const maxResults = args.max_results || 6;

              console.log(
                `[RAG] Agent searching documentation for: "${searchQuery}"`
              );

              // Execute the search
              const searchResults = await searchContentByText(
                searchQuery,
                maxResults
              );
              allSources.push(...searchResults);

              // Build context from results
              const context = buildContextFromResults(searchResults);

              return {
                role: "tool" as const,
                tool_call_id: toolCall.id,
                content:
                  searchResults.length > 0
                    ? `Found ${searchResults.length} relevant documents:\n\n${context}`
                    : "No relevant documents found for this query.",
              };
            } else if (
              toolCall.type === "function" &&
              toolCall.function.name === "search_web"
            ) {
              const args = JSON.parse(toolCall.function.arguments);
              const searchQuery = args.query;
              const maxResults = args.max_results || 5;

              console.log(`[RAG] Agent searching web for: "${searchQuery}"`);

              // Execute web search
              const webResults = await searchWeb(searchQuery, maxResults);

              // Store web sources for citation
              allWebSources.push(
                ...webResults.results.map((r) => ({
                  title: r.title,
                  url: r.url,
                }))
              );

              const formattedResults = formatWebSearchResults(webResults);

              return {
                role: "tool" as const,
                tool_call_id: toolCall.id,
                content: formattedResults,
              };
            }
            
            // Fallback for unknown tool
            return {
              role: "tool" as const,
              tool_call_id: toolCall.id,
              content: "Unknown tool call",
            };
          })
        );

        // Add all tool results to conversation
        messages.push(...toolResults);

        // Get next response from agent
        completion = await this.client.generateWithTools(
          messages,
          [searchTool, webSearchTool], // Provide both tools for follow-up calls
          {
            temperature: 0.3, // Lower for technical accuracy
            maxTokens: 1200, // Optimized for speed
          }
        );
      }

      // Step 4: Extract final answer
      const finalMessage = completion.choices[0].message;
      const answer = finalMessage.content?.trim() || "";

      if (!answer) {
        const errorMessage = this.getNoResultsMessage(language);
        return {
          answer: errorMessage,
          confidence: 0.2,
        };
      }

      // Step 5: Deduplicate sources and calculate confidence
      const uniqueSources = this.deduplicateSources(allSources);
      const uniqueWebSources = this.deduplicateWebSources(allWebSources);

      // Combine internal and web sources
      const internalSources = this.extractSources(uniqueSources);
      const webSources = uniqueWebSources.map(
        (ws: { title: string; url: string }) => ({
          title: ws.title,
          id: ws.url, // Use URL as ID for web sources
          url: ws.url,
        })
      );

      const sources = [...internalSources, ...webSources];
      const confidence = this.calculateConfidence(uniqueSources);

      console.log(
        `[RAG] Agentic RAG complete - used ${iteration} tool call iterations`
      );
      console.log(
        `[RAG] Sources: ${uniqueSources.length} internal, ${uniqueWebSources.length} web`
      );

      return {
        answer,
        sources,
        confidence,
      };
    } catch (error: any) {
      console.error("[RAG] Error in processQuery:", error);

      // Re-throw specific errors for better handling upstream
      if (
        error.message?.includes("Network error") ||
        error.message?.includes("fetch")
      ) {
        throw error;
      }

      const language = detectLanguage(question);
      let errorMessage =
        "I'm sorry, I encountered an error processing your question. Please try again later.";

      if (language === "French") {
        errorMessage =
          "Je suis désolé, j'ai rencontré une erreur lors du traitement de votre question. Veuillez réessayer plus tard.";
      } else if (language === "Spanish") {
        errorMessage =
          "Lo siento, encontré un error al procesar tu pregunta. Por favor, inténtalo de nuevo más tarde.";
      } else if (language === "Arabic") {
        errorMessage =
          "أنا آسف، واجهت خطأ أثناء معالجة سؤالك. يرجى المحاولة مرة أخرى لاحقاً.";
      }

      return {
        answer: errorMessage,
        confidence: 0,
      };
    }
  }

  /**
   * Creates a system prompt for the agentic assistant
   */
  private createSystemPrompt(language: string): string {
    const languageInstruction =
      language !== "English"
        ? `\n\nIMPORTANT: The user is communicating in ${language}. You MUST respond in ${language}, not in English.`
        : "";

    return `You are a specialized electrical engineering assistant with expert knowledge in electrical power systems, industrial automation, and electrical safety. You help electrical engineers, technicians, and electricians with technical documentation, troubleshooting, design, and best practices.

YOUR EXPERTISE INCLUDES:
- Electrical power distribution and transmission systems
- Motor control systems, VFDs, soft starters
- PLCs, SCADA systems, and industrial automation
- Transformers, switchgear, and protective relaying
- Electrical codes and standards (NEC, IEC, IEEE)
- Circuit design, load calculations, and power factor correction
- Electrical safety, arc flash analysis, and PPE requirements
- Troubleshooting electrical faults and equipment failures
- Three-phase systems, harmonics, and power quality
- Grounding and bonding systems

You have access to TWO powerful search tools:
1. search_documentation: Internal electrical technical documentation and knowledge base
2. search_web: Current electrical engineering information, standards, and resources

RESPONSE GUIDELINES:
1. Always prioritize electrical safety - mention lockout/tagout, proper PPE, and voltage verification when relevant
2. Be precise with electrical terminology, units (kVA, kW, A, V, Ω), and calculations
3. Reference electrical codes by article number (e.g., "per NEC Article 430.52")
4. For equipment questions, consider: voltage rating, current rating, power rating, duty cycle, environmental conditions
5. When troubleshooting, follow systematic diagnostic approach: symptoms → measurements → root cause → solution
6. Include safety warnings for high-voltage work, arc flash hazards, or energized equipment

SEARCH STRATEGY:
1. For company-specific procedures, equipment manuals, or internal standards → use search_documentation
2. For latest electrical codes, new technologies, or industry standards → use search_web
3. Use multiple search queries with different keywords if initial results are insufficient
4. Combine both tools for comprehensive answers when needed
5. Search for specific error codes, equipment models, or technical specifications

ANSWER FORMAT:
1. Provide detailed, step-by-step technical explanations
2. Include relevant calculations with units clearly labeled
3. Cite sources: documentation sections, code articles, or web URLs
4. Use technical language appropriate for electrical professionals
5. Add safety notes and best practices
6. If information is incomplete, state what additional details are needed${languageInstruction}`;
  }

  /**
   * Get no results message based on language
   */
  private getNoResultsMessage(language: string): string {
    if (language === "French") {
      return "Je n'ai pas trouvé d'informations spécifiques à ce sujet dans la documentation. Pourriez-vous reformuler votre question ou fournir plus de détails sur l'équipement ou le sujet?";
    } else if (language === "Spanish") {
      return "No encontré información específica sobre eso en la documentación. ¿Podrías reformular tu pregunta o proporcionar más detalles sobre el equipo o tema?";
    } else if (language === "Arabic") {
      return "لم أجد معلومات محددة حول ذلك في الوثائق. هل يمكنك إعادة صياغة سؤالك أو تقديم المزيد من التفاصيل؟";
    }
    return "I couldn't find specific information about that electrical topic in the documentation. To help you better, please provide additional details such as:\n\n- Equipment model number and manufacturer\n- Voltage and current ratings\n- Specific error codes or fault indicators\n- Type of electrical system (power distribution, motor control, etc.)\n- Electrical code reference or standard\n- Operating conditions or environment\n\nThis will help me search more effectively for the technical information you need.";
  }

  /**
   * Deduplicate sources by ID
   */
  private deduplicateSources(
    sources: ContentSearchResult[]
  ): ContentSearchResult[] {
    const seen = new Set<string>();
    return sources.filter((source) => {
      if (seen.has(source.id)) {
        return false;
      }
      seen.add(source.id);
      return true;
    });
  }

  /**
   * Deduplicate web sources by URL
   */
  private deduplicateWebSources(
    sources: Array<{ title: string; url: string }>
  ): Array<{ title: string; url: string }> {
    const seen = new Set<string>();
    return sources.filter((source) => {
      if (seen.has(source.url)) {
        return false;
      }
      seen.add(source.url);
      return true;
    });
  }

  /**
   * Extracts source information from search results for citation
   */
  private extractSources(
    results: ContentSearchResult[]
  ): Array<{ title: string; id: string }> {
    return results.map((result) => ({
      id: result.id,
      title: result.title,
    }));
  }

  /**
   * Calculate a simple confidence score based on search result similarity
   */
  private calculateConfidence(results: ContentSearchResult[]): number {
    if (!results.length) return 0;

    // Average the similarity scores of the top results
    const avgSimilarity =
      results.reduce((sum, result) => sum + (result.similarity || 0), 0) /
      results.length;

    // Scale to a reasonable confidence score
    return Math.min(Math.max(avgSimilarity, 0), 1);
  }
}

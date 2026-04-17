import { supabase } from "./supabase";
import { embeddingService } from "./embeddingService";

/**
 * Interface for content item search results
 */
export interface ContentSearchResult {
  id: string;
  title: string;
  content: string | null;
  similarity?: number;
  pageNumbers?: number[];
}

/**
 * Performs semantic search using vector embeddings with fallback to keyword search
 *
 * @param query - The search query text
 * @param maxResults - Maximum number of results to return
 * @returns Array of matching content items with relevance scores
 */
export async function searchContentByText(
  query: string,
  maxResults: number = 5
): Promise<ContentSearchResult[]> {
  try {
    console.log("[VectorSearch] Starting semantic search for query:", query);

    // Step 1: Generate embedding for the query
    let queryEmbedding: number[];
    try {
      queryEmbedding = await embeddingService.embed(query);
      console.log(
        "[VectorSearch] Generated query embedding (dimension:",
        queryEmbedding.length,
        ")"
      );
    } catch (embeddingError) {
      console.error(
        "[VectorSearch] Failed to generate embedding, falling back to keyword search:",
        embeddingError
      );
      return await fallbackKeywordSearch(query, maxResults);
    }

    // Step 2: Use the match_document_chunks RPC function for vector similarity search
    console.log("[VectorSearch] Performing vector similarity search");
    // @ts-expect-error - RPC function types not generated yet
    const chunksResponse = await supabase.rpc("match_document_chunks", {
      query_embedding: queryEmbedding,
      match_count: maxResults * 6, // Reduced multiplier for faster processing
      similarity_threshold: 0.38, // Slightly higher threshold for better quality/speed balance
      content_item_filter: null,
    });

    const chunks = chunksResponse.data as Array<{
      id: string;
      content_item_id: string;
      chunk_text: string;
      page_number: number | null;
      section_title: string | null;
      similarity: number;
    }> | null;

    const chunksError = chunksResponse.error;

    if (chunksError) {
      console.error("[VectorSearch] Vector search error:", chunksError);
      return await fallbackKeywordSearch(query, maxResults);
    }

    if (!chunks || chunks.length === 0) {
      console.log(
        "[VectorSearch] No matching chunks found with vector search, trying keyword fallback"
      );
      return await fallbackKeywordSearch(query, maxResults);
    }

    console.log(
      `[VectorSearch] Found ${
        chunks.length
      } matching chunks (min similarity: ${Math.min(
        ...chunks.map((c) => c.similarity)
      ).toFixed(3)})`
    );

    // Step 3: Group chunks by content_item_id and aggregate
    const grouped = new Map<
      string,
      {
        chunks: typeof chunks;
        maxSimilarity: number;
        combinedText: string;
        pageNumbers: Set<number>;
      }
    >();

    for (const chunk of chunks) {
      const itemId = chunk.content_item_id;
      if (!itemId) continue;

      if (!grouped.has(itemId)) {
        grouped.set(itemId, {
          chunks: [],
          maxSimilarity: 0,
          combinedText: "",
          pageNumbers: new Set(),
        });
      }

      const group = grouped.get(itemId)!;
      group.chunks.push(chunk);
      group.maxSimilarity = Math.max(
        group.maxSimilarity,
        chunk.similarity || 0
      );

      // Add section title if available
      if (chunk.section_title) {
        group.combinedText += `\n### ${chunk.section_title}\n`;
      }
      group.combinedText += chunk.chunk_text + "\n\n";

      // Track page numbers
      if (chunk.page_number !== null) {
        group.pageNumbers.add(chunk.page_number);
      }
    }

    // Step 4: Get content item details
    const contentItemIds = Array.from(grouped.keys());
    const itemsResponse = await supabase
      .from("content_items")
      .select("id, title")
      .in("id", contentItemIds);

    const items = itemsResponse.data as Array<{
      id: string;
      title: string;
    }> | null;
    const itemsError = itemsResponse.error;

    if (itemsError) {
      console.error("[VectorSearch] Error fetching content items:", itemsError);
      throw itemsError;
    }

    if (!items || items.length === 0) {
      console.log("[VectorSearch] No content items found for matching chunks");
      return [];
    }

    // Step 5: Build results
    const results: ContentSearchResult[] = items.map((item) => {
      const group = grouped.get(item.id)!;
      return {
        id: item.id,
        title: item.title,
        content: group.combinedText.trim(),
        similarity: group.maxSimilarity,
        pageNumbers: Array.from(group.pageNumbers).sort((a, b) => a - b),
      };
    });

    // Sort by similarity and return top results
    results.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));
    console.log(
      `[VectorSearch] Returning ${Math.min(
        maxResults,
        results.length
      )} results (top similarity: ${
        results[0]?.similarity?.toFixed(3) || "N/A"
      })`
    );

    return results.slice(0, maxResults);
  } catch (error) {
    console.error("[VectorSearch] Semantic search failed:", error);
    // Fallback to keyword search on any error
    return await fallbackKeywordSearch(query, maxResults);
  }
}

/**
 * Fallback keyword-based search when vector search fails
 * This provides a safety net for when embeddings are unavailable
 */
async function fallbackKeywordSearch(
  query: string,
  maxResults: number
): Promise<ContentSearchResult[]> {
  console.log("[VectorSearch] Using fallback keyword search");

  const stopWords = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "but",
    "in",
    "on",
    "at",
    "to",
    "for",
    "of",
    "with",
    "is",
    "are",
    "was",
    "were",
    "le",
    "la",
    "les",
    "un",
    "une",
    "des",
    "et",
    "ou",
    "dans",
    "sur",
    "pour",
    "de",
    "du",
    "est",
    "sont",
    "el",
    "la",
    "los",
    "las",
    "un",
    "una",
    "y",
    "o",
    "en",
    "por",
    "para",
    "de",
    "del",
    "es",
    "son",
  ]);

  const keywords = query
    .toLowerCase()
    .split(/\s+/)
    .filter((k) => k.length > 2 && !stopWords.has(k))
    .map((k) => k.replace(/[.,!?;:]/g, ""));

  console.log("[VectorSearch] Extracted keywords:", keywords);

  // Search document chunks with keyword matching
  const chunksResponse = await supabase
    .from("document_chunks")
    .select("id, content_item_id, chunk_text, page_number")
    .not("chunk_text", "is", null)
    .limit(100);

  const chunks = chunksResponse.data as Array<{
    id: string;
    content_item_id: string | null;
    chunk_text: string;
    page_number: number | null;
  }> | null;

  if (!chunks || chunks.length === 0) {
    console.log("[VectorSearch] No chunks available for keyword search");
    return [];
  }

  // Filter and score chunks
  const scoredChunks = chunks
    .map((chunk) => {
      const text = chunk.chunk_text.toLowerCase();
      let score = 0;
      keywords.forEach((kw) => {
        const count = (
          text.match(
            new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
          ) || []
        ).length;
        score += count;
      });
      return { ...chunk, score };
    })
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score);

  // Group by content item
  const grouped = new Map<
    string,
    {
      chunks: typeof scoredChunks;
      totalScore: number;
      text: string;
      pages: Set<number>;
    }
  >();

  for (const chunk of scoredChunks.slice(0, 30)) {
    const itemId = chunk.content_item_id;
    if (!itemId) continue;

    if (!grouped.has(itemId)) {
      grouped.set(itemId, {
        chunks: [],
        totalScore: 0,
        text: "",
        pages: new Set(),
      });
    }

    const group = grouped.get(itemId)!;
    group.chunks.push(chunk);
    group.totalScore += chunk.score;
    group.text += chunk.chunk_text + "\n\n";
    if (chunk.page_number) group.pages.add(chunk.page_number);
  }

  // Get content item details
  const itemIds = Array.from(grouped.keys());
  if (itemIds.length === 0) return [];

  const itemsResponse = await supabase
    .from("content_items")
    .select("id, title")
    .in("id", itemIds);

  const items = itemsResponse.data as Array<{
    id: string;
    title: string;
  }> | null;

  if (!items) return [];

  const results: ContentSearchResult[] = items.map((item) => {
    const group = grouped.get(item.id)!;
    return {
      id: item.id,
      title: item.title,
      content: group.text.trim(),
      similarity: Math.min(0.7, group.totalScore * 0.05),
      pageNumbers: Array.from(group.pages).sort((a, b) => a - b),
    };
  });

  results.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));
  console.log(
    `[VectorSearch] Fallback search returning ${Math.min(
      maxResults,
      results.length
    )} results`
  );

  return results.slice(0, maxResults);
}

/**
 * Builds a context string from search results to provide to the LLM
 *
 * @param results - Array of content search results
 * @returns Formatted context string with metadata
 */
export function buildContextFromResults(
  results: ContentSearchResult[]
): string {
  if (!results || results.length === 0) {
    return "";
  }

  return results
    .map((item, index) => {
      const similarity = item.similarity
        ? `(Relevance: ${(item.similarity * 100).toFixed(0)}%)`
        : "";
      const pages =
        item.pageNumbers && item.pageNumbers.length > 0
          ? `\nPages: ${item.pageNumbers.join(", ")}`
          : "";

      return `
══════════════════════════════════════════════════════════
[ELECTRICAL DOCUMENT ${index + 1}: ${item.title}] ${similarity}${pages}
══════════════════════════════════════════════════════════

${item.content}

──────────────────────────────────────────────────────────
`;
    })
    .join("\n");
}

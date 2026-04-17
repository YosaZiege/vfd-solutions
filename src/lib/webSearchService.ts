/**
 * Web Search Service for Agentic RAG
 * Integrates external web search to supplement internal documentation
 */

export interface WebSearchResult {
  title: string;
  url: string;
  content: string;
  score?: number;
}

export interface WebSearchResponse {
  results: WebSearchResult[];
  query: string;
}

/**
 * Tavily API implementation
 * Tavily is designed specifically for AI agents and provides high-quality search results
 */
async function searchWithTavily(query: string, maxResults: number = 5): Promise<WebSearchResponse> {
  const apiKey = process.env.TAVILY_API_KEY;
  
  if (!apiKey) {
    console.warn('[WebSearch] TAVILY_API_KEY not found, web search will be disabled');
    return { results: [], query };
  }

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'advanced', // 'basic' or 'advanced'
        include_answer: false,
        include_raw_content: false,
        max_results: maxResults,
        include_domains: [], // Optional: restrict to specific domains
        exclude_domains: [], // Optional: exclude specific domains
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('[WebSearch] Tavily API error:', error);
      return { results: [], query };
    }

    const data = await response.json();
    
    const results: WebSearchResult[] = (data.results || []).map((result: any) => ({
      title: result.title,
      url: result.url,
      content: result.content,
      score: result.score,
    }));

    console.log(`[WebSearch] Tavily returned ${results.length} results for: "${query}"`);
    return { results, query };
  } catch (error) {
    console.error('[WebSearch] Error searching with Tavily:', error);
    return { results: [], query };
  }
}

/**
 * SerpAPI implementation (Google Search alternative)
 * Requires SERPAPI_KEY environment variable
 */
async function searchWithSerpAPI(query: string, maxResults: number = 5): Promise<WebSearchResponse> {
  const apiKey = process.env.SERPAPI_KEY;
  
  if (!apiKey) {
    console.warn('[WebSearch] SERPAPI_KEY not found');
    return { results: [], query };
  }

  try {
    const params = new URLSearchParams({
      q: query,
      api_key: apiKey,
      num: maxResults.toString(),
      engine: 'google',
    });

    const response = await fetch(`https://serpapi.com/search?${params}`);
    
    if (!response.ok) {
      const error = await response.text();
      console.error('[WebSearch] SerpAPI error:', error);
      return { results: [], query };
    }

    const data = await response.json();
    
    const results: WebSearchResult[] = (data.organic_results || []).map((result: any) => ({
      title: result.title,
      url: result.link,
      content: result.snippet || '',
      score: result.position ? 1 / result.position : 0,
    }));

    console.log(`[WebSearch] SerpAPI returned ${results.length} results for: "${query}"`);
    return { results, query };
  } catch (error) {
    console.error('[WebSearch] Error searching with SerpAPI:', error);
    return { results: [], query };
  }
}

/**
 * DuckDuckGo API implementation (Free alternative)
 * No API key required
 */
async function searchWithDuckDuckGo(query: string, maxResults: number = 5): Promise<WebSearchResponse> {
  try {
    // Using DuckDuckGo's HTML search
    const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
    
    if (!response.ok) {
      console.error('[WebSearch] DuckDuckGo search failed');
      return { results: [], query };
    }

    const html = await response.text();
    
    // Basic parsing of DDG results (this is a simplified version)
    // In production, you might want to use a proper HTML parser
    const results: WebSearchResult[] = [];
    const resultRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([^<]*)<\/a>/g;
    
    let match;
    let count = 0;
    while ((match = resultRegex.exec(html)) !== null && count < maxResults) {
      results.push({
        title: match[2].trim(),
        url: match[1],
        content: match[3].trim(),
        score: 1 - (count / maxResults),
      });
      count++;
    }

    console.log(`[WebSearch] DuckDuckGo returned ${results.length} results for: "${query}"`);
    return { results, query };
  } catch (error) {
    console.error('[WebSearch] Error searching with DuckDuckGo:', error);
    return { results: [], query };
  }
}

/**
 * Main web search function that automatically selects the best available search provider
 * Priority: Tavily > SerpAPI > DuckDuckGo (fallback)
 */
export async function searchWeb(query: string, maxResults: number = 5): Promise<WebSearchResponse> {
  console.log(`[WebSearch] Searching web for: "${query}"`);
  
  // Try Tavily first (best for AI agents)
  if (process.env.TAVILY_API_KEY) {
    return await searchWithTavily(query, maxResults);
  }
  
  // Try SerpAPI as fallback
  if (process.env.SERPAPI_KEY) {
    return await searchWithSerpAPI(query, maxResults);
  }
  
  // Use DuckDuckGo as free fallback (may be less reliable)
  console.warn('[WebSearch] No API keys found, falling back to DuckDuckGo (limited functionality)');
  return await searchWithDuckDuckGo(query, maxResults);
}

/**
 * Format web search results into a context string for the LLM
 */
export function formatWebSearchResults(response: WebSearchResponse): string {
  if (response.results.length === 0) {
    return 'No web search results found.';
  }

  let formatted = `Web Search Results for "${response.query}":\n\n`;
  
  response.results.forEach((result, index) => {
    formatted += `[${index + 1}] ${result.title}\n`;
    formatted += `URL: ${result.url}\n`;
    formatted += `${result.content}\n\n`;
  });

  return formatted;
}

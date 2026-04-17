# VFD Solutions Documentation Platform

A modern **Agentic RAG** (Retrieval Augmented Generation) system for electrical documentation, combining internal knowledge base search with real-time web search capabilities.

## What's New: Agentic RAG with Web Search

This platform now features **agentic capabilities** where an AI agent intelligently decides when to:

- Search internal documentation
- Search the web for current information 
- Combine both sources for comprehensive answers

## Features

- **Agentic RAG System**: AI agent that autonomously chooses search strategies
- **Dual Search Tools**: Internal documentation + web search
- **Multi-language Support**: English, French, Spanish, Arabic
- **Vector Search**: Semantic search using OpenAI embeddings + Supabase pgvector
- **Role-Based Access**: Admin, Manager, User roles
- **Document Management**: Upload, process, and manage technical documentation
- **Chat Assistant**: Interactive AI assistant with source citations
- **Analytics Dashboard**: Usage tracking and insights

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **AI/ML**: OpenAI GPT-4 with function calling
- **Database**: Supabase (PostgreSQL + pgvector)
- **Search**: Tavily API / SerpAPI (configurable)
- **Styling**: Tailwind CSS 4
- **Authentication**: Supabase Auth

## Getting Started

### Prerequisites

- Node.js 18+
- Supabase account
- OpenAI API key
- (Optional) Tavily or SerpAPI key for web search

### Installation

1. Clone the repository:

```bash
git clone <your-repo-url>
cd Rag_Ai
```

2. Install dependencies:

```bash
npm install
```

3. Set up environment variables:

```bash
cp example.env .env
```

Edit `.env` and add your keys:

- `OPENAI_API_KEY` - Required for AI features
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` - Required for database
- `TAVILY_API_KEY` - Optional, for web search (recommended)
- `SERPAPI_KEY` - Optional, alternative to Tavily

4. Run the development server:

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000)

### Web Search Setup

The system works without web search API keys (falls back to DuckDuckGo), but for best results:

**Option 1 - Tavily (Recommended)**:

1. Sign up at [tavily.com](https://tavily.com)
2. Get API key
3. Add `TAVILY_API_KEY=tvly-xxx` to `.env`

**Option 2 - SerpAPI**:

1. Sign up at [serpapi.com](https://serpapi.com)
2. Get API key
3. Add `SERPAPI_KEY=xxx` to `.env`

See [WEB_SEARCH_SETUP.md](./WEB_SEARCH_SETUP.md) for detailed instructions.

## How It Works

### Agentic RAG Flow

1. **User asks a question**
2. **AI Agent analyzes** the question
3. **Agent decides** which tools to use:
   - Internal docs for company-specific info
   - Web search for current events/standards
   - Both for comprehensive answers
4. **Agent searches** using chosen tool(s)
5. **Agent synthesizes** information from all sources
6. **User receives** detailed answer with citations

### Example Queries

**Internal Documentation**:

```
"How do I install a circuit breaker according to our procedures?"
→ Uses search_documentation only
```

**Current Information**:

```
"What are the latest NEC 2024 electrical code changes?"
→ Uses search_web only
```

**Hybrid**:

```
"How does our grounding system compare to industry standards?"
→ Uses both search_documentation and search_web
```

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   └── chat/          # Chat API endpoint
│   ├── (auth)/            # Auth pages
│   └── (dashboard)/       # Dashboard pages
├── lib/
│   ├── ragAssistant.ts    # Main agentic RAG logic
│   ├── webSearchService.ts # Web search integration (NEW!)
│   ├── vectorSearch.ts    # Internal doc search
│   ├── openaiClient.ts    # OpenAI integration
│   └── embeddingService.ts # Document embeddings
└── components/            # React components
```

## Key Files

- `src/lib/ragAssistant.ts` - Agentic RAG orchestrator with tool calling
- `src/lib/webSearchService.ts` - Web search provider (Tavily/SerpAPI/DDG)
- `src/lib/vectorSearch.ts` - Vector similarity search
- `src/app/api/chat/route.ts` - Chat API endpoint

## Scripts

Located in `scripts/`:

- `seed-all.js` - Initialize database with sample data
- `create-admin.js` - Create admin user
- `ingest-unstructured.js` - Process and ingest documents
- `verify-db.js` - Verify database setup

## Architecture

See [AGENTIC_RAG_ARCHITECTURE.md](./AGENTIC_RAG_ARCHITECTURE.md) for detailed architecture diagrams and explanations.

## Cost Considerations

### With Web Search (Agentic RAG)

- OpenAI: ~2-3x standard RAG (due to function calling)
- Tavily: ~$0.002 per search (free tier available)
- SerpAPI: ~$0.002 per search (100 free/month)

### Without Web Search (Standard RAG)

- OpenAI: Standard token costs
- No additional search API costs

The agent only uses web search when beneficial, optimizing costs automatically.

## Development

### Run development server:

```bash
npm run dev
```

### Build for production:

```bash
npm run build
npm start
```

### Lint:

```bash
npm run lint
```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling)
- [Tavily API Docs](https://docs.tavily.com)

## Deploy on Vercel

The easiest way to deploy:

1. Push to GitHub
2. Import to [Vercel](https://vercel.com/new)
3. Add environment variables
4. Deploy!

Check out [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for details.

## Troubleshooting

### Web search not working?

- Check `.env` has API keys
- Restart dev server after adding keys
- Check logs for `[WebSearch]` messages

### Agent not using web search?

- Agent decides based on query
- Try queries about current events
- Check system prompt in `ragAssistant.ts`

### Build errors?

```bash
rm -rf .next node_modules
npm install
npm run dev
```

# VFD Solutions — Agentic RAG Documentation Platform
## Technical Documentation

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Architecture Overview](#3-architecture-overview)
4. [Agentic RAG — How It Works](#4-agentic-rag--how-it-works)
5. [Tech Stack](#5-tech-stack)
6. [Database Schema](#6-database-schema)
7. [Document Ingestion Pipeline](#7-document-ingestion-pipeline)
8. [Vector Search Engine](#8-vector-search-engine)
9. [Web Search Integration](#9-web-search-integration)
10. [API Endpoints](#10-api-endpoints)
11. [Frontend & UI](#11-frontend--ui)
12. [Roles & Permissions](#12-roles--permissions)
13. [Multi-language Support](#13-multi-language-support)
14. [Configuration & Environment](#14-configuration--environment)
15. [Scripts & Utilities](#15-scripts--utilities)
16. [Project Structure](#16-project-structure)

---

## 1. Project Overview

**VFD Solutions** is a full-stack **Agentic RAG** (Retrieval-Augmented Generation) platform designed to serve as an intelligent documentation and troubleshooting assistant for electrical engineers, technicians, and field workers in industrial environments.

The platform combines a private, domain-specific knowledge base (internal technical documentation, equipment manuals, field solutions) with real-time web search, all orchestrated by an autonomous AI agent. The agent decides *on its own* which information sources to consult, executes multiple searches if needed, and synthesizes a complete, cited answer.

This project was built in the context of **The 24 Build-Off Hackathon 2026** (GEIW — ENSET Mohammedia), under the theme **"Agentic AI: Towards the Autonomous and Intelligent Factory"**.

---

## 2. Problem Statement

Industrial and electrical environments generate massive volumes of technical documentation: manufacturer manuals, installation guides, troubleshooting procedures, electrical code standards (NEC, IEC, IEEE), wiring diagrams, and field-recorded solutions. These documents are scattered, hard to search, and often outdated relative to evolving standards.

**Key pain points:**
- Technicians waste time searching multiple disconnected sources.
- Standard keyword search fails to understand the *intent* of a technical query.
- No single system combines private company knowledge with up-to-date external standards.
- Critical safety information (arc flash, lockout/tagout, PPE) must be surfaced proactively.

**What VFD Solutions solves:**
- Unified, semantic search over a company's entire document library.
- Autonomous reasoning agent that fills gaps with real-time web search.
- Structured answers with full source citations (internal docs + web URLs).
- Support for multilingual teams (EN, FR, ES, AR).

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                          USER (Browser)                              │
│              Next.js 15 App — Chat UI / Dashboard / Library          │
└────────────────────────────┬────────────────────────────────────────┘
                             │  POST /api/chat
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     AGENTIC RAG ORCHESTRATOR                         │
│                      src/lib/ragAssistant.ts                         │
│                                                                      │
│  1. Detect language                                                  │
│  2. Build system prompt + user message                               │
│  3. Call GPT-4 with tool definitions                                 │
│  4. Agent loop (max 4 iterations):                                   │
│     ├── tool: search_documentation  ──▶  Vector Search (Supabase)   │
│     └── tool: search_web            ──▶  Tavily / SerpAPI / DDG      │
│  5. Synthesize final answer + deduplicate sources                    │
└──────────┬───────────────────────────────────┬──────────────────────┘
           │                                   │
           ▼                                   ▼
┌─────────────────────┐             ┌──────────────────────┐
│  VECTOR SEARCH      │             │  WEB SEARCH SERVICE   │
│  vectorSearch.ts    │             │  webSearchService.ts  │
│                     │             │                       │
│  1. Embed query     │             │  Priority chain:      │
│     (OpenAI 3-small)│             │  1. Tavily API        │
│  2. pgvector RPC    │             │  2. SerpAPI           │
│     similarity ≥0.38│             │  3. DuckDuckGo        │
│  3. Group by doc    │             │                       │
│  4. Fallback:       │             └──────────────────────┘
│     keyword search  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPABASE (PostgreSQL + pgvector)                   │
│                                                                      │
│  content_items        document_chunks         profiles               │
│  content_categories   ai_interactions         clients                │
│  categories           client_equipment        content_images         │
└─────────────────────────────────────────────────────────────────────┘
           ▲
           │  Ingestion Pipeline
┌──────────┴──────────────────────────────────────────────────────────┐
│                  DOCUMENT INGESTION PIPELINE                         │
│                   documentIngestion.ts                               │
│                                                                      │
│  PDF Upload → Split (10 pages/chunk) → Unstructured API             │
│  → Semantic Chunking (~1000 tokens) → OpenAI Embeddings             │
│  → Batch upsert to document_chunks                                   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 4. Agentic RAG — How It Works

The core innovation is the **agentic loop** inside `src/lib/ragAssistant.ts`. Unlike classic RAG (which always retrieves then generates), this system gives the AI model two tools and lets it decide autonomously:

### Tools exposed to the agent

| Tool | When used |
|------|-----------|
| `search_documentation` | Company-specific procedures, equipment manuals, internal standards, error codes |
| `search_web` | Latest electrical codes (NEC 2024, IEC updates), new technologies, manufacturer info not in the knowledge base |

### Agent loop flow

```
User question
     │
     ▼
Language detection (EN / FR / ES / AR)
     │
     ▼
GPT-4 + system prompt + [search_documentation, search_web] tools
     │
     ▼
┌─── Agent decides: need tool? ───────────────────────┐
│    YES → execute tool call(s) in parallel            │
│         ├── search_documentation → pgvector query    │
│         └── search_web           → Tavily/SerpAPI    │
│    Tool results appended to message history          │
│    Agent called again (next iteration)               │
│    (max 4 iterations)                                │
└──────────────────────────────────────────────────────┘
     │
     ▼
Final answer synthesis with:
  - Combined context from all tool results
  - Deduplicated internal sources (by UUID)
  - Deduplicated web sources (by URL)
  - Confidence score (avg vector similarity)
```

### System prompt expertise

The agent is prompted as a specialized electrical engineering assistant with deep knowledge of:
- Power distribution and transmission systems
- Motor control — VFDs, soft starters
- PLCs, SCADA, industrial automation
- Transformers, switchgear, protective relaying
- Electrical codes: NEC, IEC, IEEE
- Arc flash analysis and electrical safety
- Three-phase systems, power quality, harmonics
- Grounding and bonding

The system prompt enforces:
- Always surface safety warnings (LOTO, arc flash, PPE)
- Reference code articles by number (e.g., "NEC Article 430.52")
- Structured troubleshooting approach: symptoms → measurements → root cause → solution
- Respond in the user's detected language

---

## 5. Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router, Turbopack) |
| **UI** | React 19, Tailwind CSS 4, HeadlessUI, HeroIcons, Lucide |
| **AI Model** | OpenAI GPT-4 (function calling / tool use) |
| **Embeddings** | OpenAI `text-embedding-3-small` — 1536 dimensions |
| **Database** | Supabase (PostgreSQL 15 + pgvector extension) |
| **Auth** | Supabase Auth (email/password, role-based) |
| **Document parsing** | Unstructured API (`hi_res` / `fast` strategies) |
| **PDF processing** | `pdf-lib` (split), `pdf-parse`, `pdfjs-dist` |
| **Web search** | Tavily API / SerpAPI / DuckDuckGo (fallback chain) |
| **i18n** | next-intl (EN, FR, ES, AR) |
| **PWA** | next-pwa |
| **Forms** | react-hook-form + zod validation |
| **Rich text** | react-quill |
| **PDF generation** | jsPDF |
| **Deployment** | Vercel (vercel.json configured) |

---

## 6. Database Schema

The Supabase PostgreSQL database uses the **pgvector** extension for similarity search.

### Core Tables

#### `profiles`
User accounts linked to Supabase Auth.
```sql
id UUID PRIMARY KEY
email TEXT UNIQUE
full_name TEXT
role TEXT  -- 'user' | 'admin'
created_at, updated_at TIMESTAMPTZ
```

#### `content_items`
The knowledge base — manufacturer documents and field solutions.
```sql
id UUID PRIMARY KEY
title TEXT
description TEXT
content TEXT           -- raw text content
file_url TEXT          -- Supabase Storage URL
content_type TEXT      -- 'manufacturer_doc' | 'field_solution'
status TEXT            -- 'draft' | 'pending' | 'published' | 'rejected'
language TEXT          -- 'en' | 'fr' | 'es' | 'ar'
view_count INTEGER
embedding vector(1536) -- document-level embedding
created_by, approved_by UUID REFERENCES profiles
```

#### `document_chunks`
Granular chunks with per-chunk vector embeddings for high-precision retrieval.
```sql
id UUID PRIMARY KEY
content_item_id UUID REFERENCES content_items
chunk_text TEXT
embedding vector(1536)
page_number INTEGER
section_title TEXT
chunk_index INTEGER
total_chunks INTEGER
has_image BOOLEAN
has_table BOOLEAN
content_type TEXT      -- 'text-only' | 'text-with-image' | 'image-description'
```

#### `categories`
Hierarchical taxonomy for document classification.
```sql
id UUID PRIMARY KEY
name TEXT
parent_id UUID REFERENCES categories  -- supports nesting
type TEXT  -- 'manufacturer' | 'equipment_type' | 'error_severity'
```

#### `ai_interactions`
Audit log of all AI assistant queries.
```sql
user_id UUID REFERENCES profiles
query TEXT
response TEXT
confidence_score FLOAT
sources JSONB
```

#### `clients` + `client_equipment`
Client company management with associated industrial equipment.

### Key Database Function

```sql
-- Vector similarity search (pgvector cosine distance)
match_document_chunks(
  query_embedding vector(1536),
  match_count integer,
  similarity_threshold float,   -- default: 0.38
  content_item_filter uuid      -- optional: scope to one document
)
RETURNS TABLE(id, content_item_id, chunk_text, page_number, section_title, similarity)
```

### PostgreSQL Extensions Used
- `vector` (pgvector) — 1536-dim cosine similarity
- `pg_trgm` — trigram text indexing
- `uuid-ossp` / `pgcrypto` — UUID generation

---

## 7. Document Ingestion Pipeline

Source: `src/lib/documentIngestion.ts`

The pipeline converts raw PDFs into searchable, semantically-indexed chunks.

### Stages

```
PDF buffer
    │
    ▼  Stage 1: Split
Split PDF into 10-page chunks (pdf-lib)
    │
    ▼  Stage 2: Parse (per chunk, with retry + exponential backoff)
Unstructured API — strategy: 'fast' or 'hi_res'
    → NarrativeText, Title, ListItem → type: 'text'
    → Image                          → type: 'image'
    → Table                          → type: 'table'
    │
    ▼  Stage 3: Semantic Chunking
chunkMixedContent()
    - ~1000 token chunks (word-based estimation × 1.3)
    - 200-token sliding context window overlap
    - Images/tables treated as atomic chunks
    - contentType: 'text-only' | 'text-with-image' | 'image-description'
    │
    ▼  Stage 4: Embeddings
OpenAI text-embedding-3-small, batch size: 50
    → vector(1536) per chunk
    │
    ▼  Stage 5: Database upsert
Batch insert to document_chunks (batch size: 50)
```

### Progress reporting
The pipeline exposes an `onProgress` callback used by the API route to stream real-time progress to the admin UI.

### Retry policy
Unstructured API calls use 3 attempts with exponential backoff (1.5s → 3s → capped at 10s).

---

## 8. Vector Search Engine

Source: `src/lib/vectorSearch.ts`

### Primary: Semantic vector search

1. Generate a 1536-dim embedding for the query using `text-embedding-3-small`.
2. Call the `match_document_chunks` Supabase RPC with `similarity_threshold: 0.38`.
3. Group matching chunks by `content_item_id`:
   - Concatenate chunk texts (with section headers when available)
   - Track `maxSimilarity`, page numbers
4. Fetch content item titles from `content_items`.
5. Sort by descending similarity, return top N.

### Fallback: Keyword search
Automatically triggered when:
- Embedding generation fails (OpenAI API error)
- Vector RPC returns 0 results
- Any unexpected error

The keyword search:
- Strips stop words (EN, FR, ES)
- Scores chunks by keyword occurrence count
- Groups and ranks by aggregate score
- Returns similarity capped at 0.7

### Context builder
`buildContextFromResults()` formats search results into structured context blocks with relevance %, page references, and section headers for the LLM.

---

## 9. Web Search Integration

Source: `src/lib/webSearchService.ts`

Three-tier fallback chain, automatically selected based on available API keys:

| Priority | Provider | Key | Best for |
|----------|----------|-----|----------|
| 1 | **Tavily** | `TAVILY_API_KEY` | AI-optimized, high quality, structured |
| 2 | **SerpAPI** | `SERPAPI_KEY` | Google results, reliable |
| 3 | **DuckDuckGo** | None | Free fallback, limited reliability |

### Tavily config
- `search_depth: 'advanced'`
- Returns: title, URL, content snippet, relevance score

### Result format passed to agent
```
Web Search Results for "query":
[1] Title
URL: https://...
Content snippet...

[2] ...
```

---

## 10. API Endpoints

### `POST /api/chat`
Main agentic RAG endpoint.

**Request:**
```json
{ "message": "How do I troubleshoot a VFD overcurrent fault?" }
```

**Response:**
```json
{
  "answer": "...",
  "sources": [
    { "title": "ABB ACS880 Manual", "id": "uuid" },
    { "title": "NEC 2024 Article 430", "id": "https://...", "url": "https://..." }
  ],
  "confidence": 0.82
}
```

### `POST /api/documents/ingest`
Trigger document ingestion for a content item already in the database.

### `GET/POST /api/users`
User management (admin only).

### `POST /api/users/create`
Create a new user account.

### `DELETE /api/users/delete`
Delete a user (admin only).

### `POST /api/clients/create-with-user`
Create a client company along with its associated user account.

### `GET /api/manifest`
PWA manifest.

---

## 11. Frontend & UI

### Pages

| Route | Description |
|-------|-------------|
| `/[locale]/login` | Authentication page |
| `/[locale]/register` | Registration page |
| `/[locale]/dashboard` | Main dashboard (stats overview) |
| `/[locale]/dashboard/assistant` | AI chat assistant |
| `/[locale]/dashboard/library` | Document knowledge base |
| `/[locale]/dashboard/library/new/document` | Upload manufacturer doc |
| `/[locale]/dashboard/library/new/solution` | Submit field solution |
| `/[locale]/dashboard/library/[id]` | Document detail view |
| `/[locale]/dashboard/library/[id]/edit` | Edit content (rich text) |
| `/[locale]/dashboard/submissions` | Submission workflow (pending review) |
| `/[locale]/dashboard/admin/categories` | Category management |
| `/[locale]/dashboard/admin/clients` | Client company management |
| `/[locale]/dashboard/admin/users` | User management |
| `/[locale]/dashboard/admin/analytics` | Usage analytics |
| `/offline` | PWA offline fallback |

### Chat UI (AI Assistant)
- Streaming loading indicator with animated dots
- Auto-resizing textarea (Shift+Enter for newline)
- Image upload slot (future: visual error code recognition)
- Collapsible source panel separating **Internal Docs** from **Web Sources**
- 60-second timeout with user-friendly retry guidance
- Interactions stored in `ai_interactions` for analytics

### Content Editor
- `react-quill` rich text editor for field solutions
- PDF viewer for manufacturer docs

---

## 12. Roles & Permissions

| Feature | User | Admin |
|---------|------|-------|
| AI Assistant | Yes | Yes |
| Browse library | Yes | Yes |
| Submit field solution | Yes | Yes |
| Upload manufacturer doc | Yes | Yes |
| Approve/reject submissions | No | Yes |
| Manage categories | No | Yes |
| Manage users | No | Yes |
| Manage clients | No | Yes |
| View analytics | No | Yes |
| Trigger document ingestion | No | Yes |

Auth is enforced via Supabase Row Level Security (RLS) policies and Next.js middleware (`src/middleware.ts`).

---

## 13. Multi-language Support

Source: `src/i18n/`

**Supported languages:** English, French, Spanish, Arabic (RTL)

Language detection in the agent (`ragAssistant.ts`) uses pattern matching on French/Spanish function words and Unicode range detection for Arabic (`\u0600-\u06FF`). The agent responds in the detected language with no additional user configuration required.

UI localization is handled by `next-intl` with locale-based routing (`/en/`, `/fr/`, `/ar/`, etc.).

---

## 14. Configuration & Environment

Copy `example.env` to `.env` and fill in:

| Variable | Required | Purpose |
|----------|----------|---------|
| `OPENAI_API_KEY` | Yes | GPT-4 + embeddings |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side Supabase access |
| `UNSTRUCTURED_API_KEY` | Yes | PDF parsing |
| `TAVILY_API_KEY` | Recommended | Web search (best quality) |
| `SERPAPI_KEY` | Optional | Web search alternative |
| `UNSTRUCTURED_TIMEOUT_MS` | Optional | API timeout (default: 300000ms) |

---

## 15. Scripts & Utilities

Located in `scripts/`:

| Script | Purpose |
|--------|---------|
| `seed-all.js` | Initialize database with sample categories and content |
| `create-admin.js` | Promote a user to admin role |
| `ingest-unstructured.js` | Batch-ingest a directory of PDFs via CLI |
| `verify-db.js` | Sanity-check DB schema and vector dimensions |

---

## 16. Project Structure

```
/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts              # Agentic RAG endpoint
│   │   │   ├── documents/ingest/route.ts  # Ingestion trigger
│   │   │   ├── users/                     # User CRUD
│   │   │   └── clients/                   # Client management
│   │   ├── components/                    # Shared layout components
│   │   │   ├── DashboardNavigation.tsx
│   │   │   ├── LanguageSwitcher.tsx
│   │   │   └── RoleBasedContent.tsx
│   │   ├── [locale]/
│   │   │   ├── (auth)/login, register
│   │   │   └── (dashboard)/
│   │   │       ├── dashboard/
│   │   │       │   ├── assistant/         # Chat UI
│   │   │       │   ├── library/           # Document library
│   │   │       │   ├── submissions/       # Review workflow
│   │   │       │   └── admin/             # Admin panels
│   │   │       └── layout.tsx
│   │   └── globals.css
│   ├── lib/
│   │   ├── ragAssistant.ts        # Agentic RAG orchestrator
│   │   ├── webSearchService.ts    # Tavily / SerpAPI / DDG
│   │   ├── vectorSearch.ts        # pgvector semantic search
│   │   ├── documentIngestion.ts   # PDF → chunks → embeddings
│   │   ├── embeddingService.ts    # OpenAI text-embedding-3-small
│   │   ├── advancedChunking.ts    # Chunking utilities
│   │   ├── openaiClient.ts        # OpenAI client wrapper
│   │   ├── supabase.ts            # Supabase client
│   │   ├── messageParser.tsx      # Markdown/rich text renderer
│   │   ├── generateClientPDF.ts   # jsPDF report generator
│   │   ├── storageUtils.ts        # Supabase Storage helpers
│   │   └── hooks/                 # SWR data-fetching hooks
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Auth state
│   │   └── ThemeContext.tsx        # Dark/light mode
│   ├── i18n/
│   │   ├── config.ts              # Locale config
│   │   └── request.ts             # next-intl integration
│   ├── types/
│   │   ├── supabase.ts            # DB type definitions
│   │   └── custom.ts              # App-level types
│   └── middleware.ts              # Auth + i18n routing
├── migrations/
│   ├── db_full_migration.sql      # Full schema + pgvector setup
│   └── 001-003_*.sql              # Incremental migrations
├── scripts/                       # DB seed / admin CLI tools
├── messages/                      # i18n translation strings
├── public/                        # Static assets
├── next.config.ts
├── vercel.json
└── package.json
```

---

*Built for The 24 Build-Off Hackathon 2026 — GEIW, ENSET Mohammedia.*
*Theme: Agentic AI — Towards the Autonomous and Intelligent Factory.*

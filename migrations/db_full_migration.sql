-- db_full_migration.sql
-- Consolidated schema + functions + extensions for backup/migration
-- Run this in Supabase SQL editor or psql as an admin/service role.

-- ======================================================
-- 0) Safety: run as a privileged user (service role) in Supabase
-- ======================================================

-- ======================================================
-- 1) REQUIRED EXTENSIONS
-- ======================================================
-- Vector operations (pgvector)
CREATE EXTENSION IF NOT EXISTS vector;
-- Useful text indexing
CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- Key/value hstore if needed by other parts
CREATE EXTENSION IF NOT EXISTS hstore;
-- UUID helpers (if some objects use uuid_generate_v4())
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- gen_random_uuid() from pgcrypto
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ======================================================
-- 2) CORE TABLES
-- ======================================================

-- Profiles (references auth.users in Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL CHECK (role IN ('user','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.categories(id),
  type TEXT NOT NULL CHECK (type IN ('manufacturer','equipment_type','error_severity')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Content items (manufacturer docs, field solutions)
CREATE TABLE IF NOT EXISTS public.content_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  file_url TEXT,
  thumbnail_url TEXT,
  content_type TEXT NOT NULL CHECK (content_type IN ('manufacturer_doc','field_solution')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','pending','published','rejected')),
  feedback TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id),
  approved_by UUID REFERENCES public.profiles(id),
  embedding vector(1536)
);

-- Content <-> Categories join
CREATE TABLE IF NOT EXISTS public.content_categories (
  content_id UUID REFERENCES public.content_items(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (content_id, category_id)
);

-- Content images
CREATE TABLE IF NOT EXISTS public.content_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  content_id UUID REFERENCES public.content_items(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  caption TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- AI interactions
CREATE TABLE IF NOT EXISTS public.ai_interactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id),
  query TEXT NOT NULL,
  response TEXT NOT NULL,
  confidence_score DOUBLE PRECISION,
  sources JSONB,
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- OCR images
CREATE TABLE IF NOT EXISTS public.ocr_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id),
  file_url TEXT NOT NULL,
  extracted_text TEXT,
  ai_interaction_id UUID REFERENCES public.ai_interactions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User activity
CREATE TABLE IF NOT EXISTS public.user_activity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('search','view_content','ai_query')),
  content_id UUID REFERENCES public.content_items(id),
  ai_interaction_id UUID REFERENCES public.ai_interactions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Optional embeddings table
CREATE TABLE IF NOT EXISTS public.embeddings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  embedding vector(1536)
);

-- Document chunks (RAG)
CREATE TABLE IF NOT EXISTS public.document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id UUID REFERENCES public.content_items(id) ON DELETE CASCADE,
  chunk_text TEXT,
  embedding vector(1536),
  page_number INTEGER,
  section_title TEXT,
  chunk_index INTEGER,
  total_chunks INTEGER,
  has_table BOOLEAN DEFAULT false,
  has_image BOOLEAN DEFAULT false,
  content_type TEXT DEFAULT 'text-only',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ======================================================
-- 3) INDEXES
-- ======================================================

-- Vector indexes
CREATE INDEX IF NOT EXISTS idx_content_items_embedding ON public.content_items USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding ON public.document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Full-text indexes
CREATE INDEX IF NOT EXISTS idx_content_items_title ON public.content_items USING GIN (to_tsvector('english', title));
CREATE INDEX IF NOT EXISTS idx_content_items_content ON public.content_items USING GIN (to_tsvector('english', content));
CREATE INDEX IF NOT EXISTS idx_document_chunks_chunk_text ON public.document_chunks USING GIN (to_tsvector('english', chunk_text));

-- Metadata indexes
CREATE INDEX IF NOT EXISTS idx_document_chunks_content_item ON public.document_chunks(content_item_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_has_image ON public.document_chunks(content_item_id, has_image);
CREATE INDEX IF NOT EXISTS idx_categories_name ON public.categories USING GIN (to_tsvector('english', name));

-- ======================================================
-- 4) FUNCTIONS
-- ======================================================

-- Random vector helper (used for smoke tests)
CREATE OR REPLACE FUNCTION public.random_vector(dim integer)
RETURNS vector
LANGUAGE plpgsql
AS $function$
DECLARE
  arr double precision[];
  res vector;
BEGIN
  SELECT array_agg(random()::double precision) INTO arr FROM generate_series(1, dim);
  EXECUTE format('SELECT ($1::double precision[])::vector(%s)', dim) INTO res USING arr;
  RETURN res;
END;
$function$;

-- match_document_chunks: vector similarity search
CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding vector(1536),
  match_count int DEFAULT 10,
  similarity_threshold double precision DEFAULT 0.7,
  content_item_filter uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  content_item_id uuid,
  chunk_text text,
  page_number int,
  section_title text,
  has_image boolean,
  has_table boolean,
  content_type text,
  similarity double precision
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    dc.id,
    dc.content_item_id,
    dc.chunk_text,
    dc.page_number,
    dc.section_title,
    COALESCE(dc.has_image, false) as has_image,
    COALESCE(dc.has_table, false) as has_table,
    COALESCE(dc.content_type, 'text-only')::text as content_type,
    1 - (dc.embedding <=> query_embedding) as similarity
  FROM public.document_chunks dc
  WHERE dc.embedding IS NOT NULL
    AND (content_item_filter IS NULL OR dc.content_item_id = content_item_filter)
    AND 1 - (dc.embedding <=> query_embedding) > similarity_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$function$;

-- hybrid_search_chunks: vector + text ranking
CREATE OR REPLACE FUNCTION public.hybrid_search_chunks(
  query_text TEXT,
  query_embedding vector(1536),
  match_count INT DEFAULT 10,
  vector_weight FLOAT DEFAULT 0.7,
  text_weight FLOAT DEFAULT 0.3
)
RETURNS TABLE (
  id uuid,
  content_item_id uuid,
  chunk_text text,
  similarity double precision,
  text_score double precision,
  combined_score double precision,
  page_number int,
  section_title text,
  has_image boolean,
  has_table boolean,
  content_type text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  WITH scored_chunks AS (
    SELECT
      dc.id,
      dc.content_item_id,
      dc.chunk_text,
      dc.page_number,
      dc.section_title,
      COALESCE(dc.has_image, false) as has_image,
      COALESCE(dc.has_table, false) as has_table,
      COALESCE(dc.content_type, 'text-only')::text as content_type,
      1 - (dc.embedding <=> query_embedding) as vector_similarity,
      COALESCE(ts_rank(to_tsvector('english', dc.chunk_text), plainto_tsquery('english', query_text)), 0.0)::double precision as text_rank
    FROM public.document_chunks dc
    WHERE dc.chunk_text IS NOT NULL
      AND dc.embedding IS NOT NULL
      AND (
        1 - (dc.embedding <=> query_embedding) > 0.5
        OR to_tsvector('english', dc.chunk_text) @@ plainto_tsquery('english', query_text)
      )
  )
  SELECT
    sc.id,
    sc.content_item_id,
    sc.chunk_text,
    sc.vector_similarity as similarity,
    sc.text_rank::double precision as text_score,
    (sc.vector_similarity * vector_weight + sc.text_rank::double precision * text_weight) as combined_score,
    sc.page_number,
    COALESCE(sc.section_title, '') as section_title,
    sc.has_image,
    sc.has_table,
    sc.content_type
  FROM scored_chunks sc
  ORDER BY (sc.vector_similarity * vector_weight + sc.text_rank * text_weight) DESC
  LIMIT match_count;
END;
$function$;

-- Update `updated_at` timestamp trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

-- storage schema variant (if storage schema exists in Supabase)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
    CREATE SCHEMA IF NOT EXISTS storage;
  END IF;
END$$;

CREATE OR REPLACE FUNCTION storage.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

-- ======================================================
-- 5) TRIGGERS
-- ======================================================

-- Attach update trigger to tables that have updated_at
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid WHERE n.nspname='public' AND c.relname='document_chunks') THEN
    DROP TRIGGER IF EXISTS update_document_chunks_updated_at ON public.document_chunks;
    CREATE TRIGGER update_document_chunks_updated_at
    BEFORE UPDATE ON public.document_chunks
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
  END IF;

  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid WHERE n.nspname='public' AND c.relname='content_items') THEN
    DROP TRIGGER IF EXISTS update_content_items_updated_at ON public.content_items;
    CREATE TRIGGER update_content_items_updated_at
    BEFORE UPDATE ON public.content_items
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;

-- ======================================================
-- 6) ROW LEVEL SECURITY / POLICIES (example for document_chunks)
-- ======================================================
ALTER TABLE IF EXISTS public.document_chunks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='document_chunks' AND policyname='allow_authenticated_select_document_chunks') THEN
    CREATE POLICY allow_authenticated_select_document_chunks
    ON public.document_chunks
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='document_chunks' AND policyname='allow_service_all_document_chunks') THEN
    CREATE POLICY allow_service_all_document_chunks
    ON public.document_chunks
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
  END IF;
END$$;

-- ======================================================
-- 7) GRANTS
-- ======================================================

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT ON public.document_chunks TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.match_document_chunks(vector(1536), integer, double precision, uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.hybrid_search_chunks(text, vector(1536), integer, double precision, double precision) TO authenticated, anon;

-- ======================================================
-- 8) VERIFICATION EXAMPLES (commented)
-- ======================================================
-- SELECT pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON p.pronamespace = n.oid WHERE n.nspname='public' AND p.proname IN ('match_document_chunks','hybrid_search_chunks');
-- SELECT * FROM public.match_document_chunks(random_vector(1536), 5, 0.0, NULL);
-- SELECT * FROM public.hybrid_search_chunks('test', random_vector(1536), 5, 0.7, 0.3);

-- End of consolidated migration file

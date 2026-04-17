-- Migration: Create clients table
-- Description: Replaces the user management with client/company management for subscription-based service
-- Run this in Supabase SQL editor

-- ======================================================
-- 1) CREATE CLIENTS TABLE
-- ======================================================

CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Basic Information
  client_name TEXT NOT NULL,
  site_name TEXT,
  entity TEXT,
  
  -- Contact Information
  contact_email TEXT,
  contact_phone TEXT,
  address TEXT,
  
  -- Equipment Information
  brands TEXT,
  equipment_references TEXT,
  installation_date DATE,
  power_rating TEXT,
  
  -- Site Assessment
  site_condition TEXT,
  
  -- Maintenance Information (plain text for now)
  planned_preventive_maintenance TEXT,
  completed_preventive_maintenance TEXT,
  corrective_maintenance TEXT,
  
  -- Spare Parts
  spare_parts TEXT,
  
  -- Notes
  notes TEXT,
  
  -- Metadata
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ======================================================
-- 2) INDEXES
-- ======================================================

CREATE INDEX IF NOT EXISTS idx_clients_client_name ON public.clients USING GIN (to_tsvector('english', client_name));
CREATE INDEX IF NOT EXISTS idx_clients_created_by ON public.clients(created_by);
CREATE INDEX IF NOT EXISTS idx_clients_created_at ON public.clients(created_at DESC);

-- ======================================================
-- 3) TRIGGERS
-- ======================================================

-- Auto-update updated_at timestamp
DROP TRIGGER IF EXISTS update_clients_updated_at ON public.clients;
CREATE TRIGGER update_clients_updated_at
BEFORE UPDATE ON public.clients
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ======================================================
-- 4) ROW LEVEL SECURITY
-- ======================================================

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read clients
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='clients' AND policyname='allow_authenticated_select_clients') THEN
    CREATE POLICY allow_authenticated_select_clients
    ON public.clients
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);
  END IF;
END$$;

-- Allow admins to insert clients
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='clients' AND policyname='allow_admin_insert_clients') THEN
    CREATE POLICY allow_admin_insert_clients
    ON public.clients
    FOR INSERT
    TO authenticated
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
      )
    );
  END IF;
END$$;

-- Allow admins to update clients
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='clients' AND policyname='allow_admin_update_clients') THEN
    CREATE POLICY allow_admin_update_clients
    ON public.clients
    FOR UPDATE
    TO authenticated
    USING (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
      )
    )
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
      )
    );
  END IF;
END$$;

-- Allow admins to delete clients
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='clients' AND policyname='allow_admin_delete_clients') THEN
    CREATE POLICY allow_admin_delete_clients
    ON public.clients
    FOR DELETE
    TO authenticated
    USING (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
      )
    );
  END IF;
END$$;

-- Allow service role full access
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='clients' AND policyname='allow_service_all_clients') THEN
    CREATE POLICY allow_service_all_clients
    ON public.clients
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
  END IF;
END$$;

-- ======================================================
-- 5) GRANTS
-- ======================================================

GRANT SELECT ON public.clients TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.clients TO authenticated;

-- ======================================================
-- 6) VERIFICATION
-- ======================================================
-- Run these to verify the migration:
-- SELECT * FROM public.clients LIMIT 1;
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'clients';

-- Migration: Create client_equipment table
-- Description: Each client can have multiple variateurs (equipment), each with its own details
-- Run this in Supabase SQL editor

-- ======================================================
-- 1) CREATE CLIENT_EQUIPMENT TABLE
-- ======================================================

CREATE TABLE IF NOT EXISTS public.client_equipment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  
  -- Equipment Identification
  name TEXT NOT NULL, -- Variateur name/identifier
  
  -- Equipment Information (moved from clients table)
  brands TEXT,
  equipment_references TEXT,
  installation_date DATE,
  power_rating TEXT,
  
  -- Site Assessment
  site_condition TEXT,
  
  -- Maintenance Information
  planned_preventive_maintenance TEXT,
  completed_preventive_maintenance TEXT,
  corrective_maintenance TEXT,
  
  -- Spare Parts
  spare_parts TEXT,
  
  -- Notes
  notes TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ======================================================
-- 2) INDEXES
-- ======================================================

CREATE INDEX IF NOT EXISTS idx_client_equipment_client_id ON public.client_equipment(client_id);
CREATE INDEX IF NOT EXISTS idx_client_equipment_name ON public.client_equipment USING GIN (to_tsvector('english', name));

-- ======================================================
-- 3) TRIGGERS
-- ======================================================

-- Auto-update updated_at timestamp
DROP TRIGGER IF EXISTS update_client_equipment_updated_at ON public.client_equipment;
CREATE TRIGGER update_client_equipment_updated_at
BEFORE UPDATE ON public.client_equipment
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ======================================================
-- 4) ROW LEVEL SECURITY
-- ======================================================

ALTER TABLE public.client_equipment ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read equipment for clients they can access
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='client_equipment' AND policyname='allow_authenticated_select_equipment') THEN
    CREATE POLICY allow_authenticated_select_equipment
    ON public.client_equipment
    FOR SELECT
    TO authenticated
    USING (
      EXISTS (
        SELECT 1 FROM public.clients
        WHERE clients.id = client_equipment.client_id
        AND (
          clients.user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
          )
        )
      )
    );
  END IF;
END$$;

-- Allow admins to insert equipment
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='client_equipment' AND policyname='allow_admin_insert_equipment') THEN
    CREATE POLICY allow_admin_insert_equipment
    ON public.client_equipment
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

-- Allow admins to update equipment
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='client_equipment' AND policyname='allow_admin_update_equipment') THEN
    CREATE POLICY allow_admin_update_equipment
    ON public.client_equipment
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

-- Allow admins to delete equipment
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='client_equipment' AND policyname='allow_admin_delete_equipment') THEN
    CREATE POLICY allow_admin_delete_equipment
    ON public.client_equipment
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
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='client_equipment' AND policyname='allow_service_all_equipment') THEN
    CREATE POLICY allow_service_all_equipment
    ON public.client_equipment
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
  END IF;
END$$;

-- ======================================================
-- 5) GRANTS
-- ======================================================

GRANT SELECT ON public.client_equipment TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.client_equipment TO authenticated;

-- ======================================================
-- 6) OPTIONAL: MIGRATE EXISTING DATA
-- ======================================================
-- If you have existing clients with equipment data, run this to migrate:
-- INSERT INTO public.client_equipment (client_id, name, brands, equipment_references, installation_date, power_rating, site_condition, planned_preventive_maintenance, completed_preventive_maintenance, corrective_maintenance, spare_parts, notes)
-- SELECT id, COALESCE(client_name, 'Equipment 1'), brands, equipment_references, installation_date, power_rating, site_condition, planned_preventive_maintenance, completed_preventive_maintenance, corrective_maintenance, spare_parts, notes
-- FROM public.clients
-- WHERE brands IS NOT NULL OR equipment_references IS NOT NULL;

-- ======================================================
-- 7) VERIFICATION
-- ======================================================
-- Run these to verify the migration:
-- SELECT * FROM public.client_equipment LIMIT 1;
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'client_equipment';

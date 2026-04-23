-- Add system flag to carriers
ALTER TABLE public.carriers ADD COLUMN IF NOT EXISTS is_system boolean DEFAULT false NOT NULL;

-- Insert canonical system carriers
INSERT INTO public.carriers (name, is_system) 
SELECT 'Unknown', true
WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Unknown');

INSERT INTO public.carriers (name, is_system) 
SELECT 'No Prior Carrier', true
WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'No Prior Carrier');

INSERT INTO public.carriers (name, is_system) 
SELECT 'Other', true
WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Other');

-- Insert required standard canonical carriers
INSERT INTO public.carriers (name, is_system) SELECT 'Pacific Life', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Pacific Life');
INSERT INTO public.carriers (name, is_system) SELECT 'MassMutual', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'MassMutual');
INSERT INTO public.carriers (name, is_system) SELECT 'American Income Life', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'American Income Life');
INSERT INTO public.carriers (name, is_system) SELECT 'Lincoln Heritage', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Lincoln Heritage');
INSERT INTO public.carriers (name, is_system) SELECT 'Colonial Penn', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Colonial Penn');
INSERT INTO public.carriers (name, is_system) SELECT 'Globe Life', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Globe Life');
INSERT INTO public.carriers (name, is_system) SELECT 'Liberty Bankers', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Liberty Bankers');
INSERT INTO public.carriers (name, is_system) SELECT 'Bankers Life', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Bankers Life');
INSERT INTO public.carriers (name, is_system) SELECT 'Foresters', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Foresters');
INSERT INTO public.carriers (name, is_system) SELECT 'Primerica', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'Primerica');
INSERT INTO public.carriers (name, is_system) SELECT 'American General / AIG', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'American General / AIG');
INSERT INTO public.carriers (name, is_system) SELECT 'TruStage', false WHERE NOT EXISTS (SELECT 1 FROM public.carriers WHERE name = 'TruStage');

-- Add new normalized columns to applications
ALTER TABLE public.applications 
ADD COLUMN IF NOT EXISTS previous_carrier_raw text,
ADD COLUMN IF NOT EXISTS previous_carrier_id uuid REFERENCES public.carriers(id);

-- Backfill raw data
UPDATE public.applications
SET previous_carrier_raw = existing_carrier_name
WHERE existing_carrier_name IS NOT NULL
  AND previous_carrier_raw IS NULL;

-- Backfill IDs with safe matching
DO $$
DECLARE
    unknown_id uuid;
    no_prior_id uuid;
    other_id uuid;
BEGIN
    SELECT id INTO unknown_id FROM public.carriers WHERE name = 'Unknown' LIMIT 1;
    SELECT id INTO no_prior_id FROM public.carriers WHERE name = 'No Prior Carrier' LIMIT 1;
    SELECT id INTO other_id FROM public.carriers WHERE name = 'Other' LIMIT 1;

    -- Match exact names first (case-insensitive)
    UPDATE public.applications a
    SET previous_carrier_id = c.id
    FROM public.carriers c
    WHERE TRIM(a.previous_carrier_raw) ILIKE c.name
      AND a.previous_carrier_id IS NULL;

    -- Handle common aliases for canonical carriers
    UPDATE public.applications a
    SET previous_carrier_id = c.id
    FROM public.carriers c
    WHERE c.name = 'American General / AIG' 
      AND (TRIM(a.previous_carrier_raw) ILIKE 'AIG' OR TRIM(a.previous_carrier_raw) ILIKE 'American General%')
      AND a.previous_carrier_id IS NULL;

    UPDATE public.applications a
    SET previous_carrier_id = c.id
    FROM public.carriers c
    WHERE c.name = 'TruStage' 
      AND (TRIM(a.previous_carrier_raw) ILIKE 'Trustage' OR TRIM(a.previous_carrier_raw) ILIKE 'Tru Stage')
      AND a.previous_carrier_id IS NULL;

    UPDATE public.applications a
    SET previous_carrier_id = c.id
    FROM public.carriers c
    WHERE c.name = 'Mutual of Omaha' 
      AND (TRIM(a.previous_carrier_raw) ILIKE 'MOO' OR TRIM(a.previous_carrier_raw) ILIKE 'Mutual of Omaha%')
      AND a.previous_carrier_id IS NULL;

    UPDATE public.applications a
    SET previous_carrier_id = c.id
    FROM public.carriers c
    WHERE c.name = 'Transamerica' 
      AND (TRIM(a.previous_carrier_raw) ILIKE 'Trans America' OR TRIM(a.previous_carrier_raw) ILIKE 'Transamerica%')
      AND a.previous_carrier_id IS NULL;

    -- Handle "None"
    UPDATE public.applications
    SET previous_carrier_id = no_prior_id
    WHERE (
        TRIM(previous_carrier_raw) ILIKE 'None' OR
        TRIM(previous_carrier_raw) ILIKE 'No Prior Carrier%' OR
        TRIM(previous_carrier_raw) ILIKE 'No Existing Carrier%'
    )
    AND previous_carrier_id IS NULL;

    -- Handle "Unknown" aliases
    UPDATE public.applications
    SET previous_carrier_id = unknown_id
    WHERE (
        TRIM(previous_carrier_raw) ILIKE 'Unknown%' OR 
        TRIM(previous_carrier_raw) ILIKE 'NA' OR 
        TRIM(previous_carrier_raw) ILIKE 'N/A' OR 
        TRIM(previous_carrier_raw) ILIKE 'New / Unknown' OR
        TRIM(previous_carrier_raw) = ''
    )
    AND previous_carrier_id IS NULL;

    -- For anything else that didn't match perfectly but exists, set it to "Other"
    UPDATE public.applications
    SET previous_carrier_id = other_id
    WHERE previous_carrier_raw IS NOT NULL 
      AND previous_carrier_id IS NULL;
      
    -- For null existing_carrier_name, default to Unknown for historical consistency
    UPDATE public.applications
    SET previous_carrier_id = unknown_id
    WHERE previous_carrier_raw IS NULL
      AND previous_carrier_id IS NULL;

END $$;

-- Add index for reporting performance
CREATE INDEX IF NOT EXISTS idx_applications_previous_carrier_id 
ON public.applications(previous_carrier_id);

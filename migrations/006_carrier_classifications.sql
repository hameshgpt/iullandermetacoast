-- 1. Add classification column
ALTER TABLE public.carriers 
ADD COLUMN IF NOT EXISTS classification text;

-- 2. Add CHECK constraint
ALTER TABLE public.carriers 
ADD CONSTRAINT check_carrier_classification 
CHECK (classification IN ('intercept_target', 'agency_writing') OR classification IS NULL);

-- 3. Backfill 'intercept_target'
UPDATE public.carriers 
SET classification = 'intercept_target'
WHERE name IN (
    'Pacific Life',
    'MassMutual',
    'American Income Life',
    'Lincoln Heritage',
    'Colonial Penn',
    'Globe Life',
    'Liberty Bankers',
    'Bankers Life',
    'Foresters',
    'Primerica',
    'American General / AIG',
    'TruStage',
    'American Amicable',
    'Unknown',
    'Other',
    'No Prior Carrier'
);

-- 4. Backfill 'agency_writing'
UPDATE public.carriers 
SET classification = 'agency_writing'
WHERE name IN (
    'Americo',
    'Corebridge',
    'Mutual of Omaha',
    'Transamerica',
    'Ethos'
);

-- 5. Deactivate any unclassified carriers
UPDATE public.carriers 
SET is_active = false
WHERE classification IS NULL AND is_active = true;

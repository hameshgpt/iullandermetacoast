CREATE TABLE comp_payout_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id),
    template_scope VARCHAR(50) NOT NULL, -- 'META_COAST_INTERNAL', 'DOWNLINE_AGENCY'
    role_type VARCHAR(50) NOT NULL, -- 'AGENT', 'MANAGER'
    payout_percent NUMERIC(5,2) NOT NULL,
    advance_months INTEGER NOT NULL DEFAULT 9,
    is_default BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    label VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_comp_payout_templates_scope ON comp_payout_templates(template_scope);
CREATE INDEX idx_comp_payout_templates_org ON comp_payout_templates(organization_id);

-- Seed Meta Coast Internal Templates
INSERT INTO comp_payout_templates (template_scope, role_type, payout_percent, advance_months, is_default, label)
VALUES 
('META_COAST_INTERNAL', 'AGENT', 35.00, 9, true, 'Internal Agent Standard Payout'),
('META_COAST_INTERNAL', 'MANAGER', 50.00, 9, false, 'Manager 50'),
('META_COAST_INTERNAL', 'MANAGER', 60.00, 9, false, 'Manager 60'),
('META_COAST_INTERNAL', 'MANAGER', 70.00, 9, false, 'Manager 70'),
('META_COAST_INTERNAL', 'MANAGER', 80.00, 9, false, 'Manager 80');

-- Seed Downline Agency Templates
-- We generate rows for 35% through 120% in 5% increments
DO $$ 
DECLARE
    rate INTEGER;
BEGIN
    FOR rate IN 35..120 BY 5 LOOP
        INSERT INTO comp_payout_templates (template_scope, role_type, payout_percent, advance_months, is_default, label)
        VALUES 
        ('DOWNLINE_AGENCY', 'AGENT', rate, 9, false, 'Agent ' || rate || '%'),
        ('DOWNLINE_AGENCY', 'MANAGER', rate, 9, false, 'Manager ' || rate || '%');
    END LOOP;
END $$;

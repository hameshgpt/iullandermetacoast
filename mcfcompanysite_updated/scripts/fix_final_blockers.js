const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------
// 1. Canonical Schema Realignment
// ---------------------------------------------------------
let schema = fs.readFileSync('migrations/001_initial_schema.sql', 'utf8');

schema = schema.replace(
  'paid_commission numeric(10,2) DEFAULT 0.00,',
  'paid_commission numeric(10,2) DEFAULT 0.00,\n    agency_comp_percent numeric,\n    matched_schedule_id uuid REFERENCES public.compensation_schedules(id) ON DELETE SET NULL,\n    agency_gross_commission numeric(10,2),\n    agent_commission_percent numeric,\n    agent_advance_months integer,\n    agent_commission_amount numeric(10,2),\n    agency_net_override_spread numeric(10,2),\n    calculated_at timestamp with time zone,\n    calculation_version integer DEFAULT 1,'
);

// Add application columns
schema = schema.replace(
  'annual_premium numeric(10,2) NOT NULL,',
  'annual_premium numeric(10,2) NOT NULL,\n    term_years integer,\n    product_variant character varying(50),'
);

// Add users columns
schema = schema.replace(
  'session_version integer DEFAULT 1,',
  'session_version integer DEFAULT 1,\n    contract_level numeric DEFAULT 100,'
);

// Fix actor_user_id -> user_id
schema = schema.replace(/actor_user_id uuid/g, 'user_id uuid');

// Append missing core tables if not already there
if (!schema.includes('carrier_product_mappings')) {
    schema += `

-- Compensation Engine Tables
CREATE TABLE public.carrier_product_mappings (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
    crm_product_type character varying(255) NOT NULL,
    schedule_product_code character varying(255) NOT NULL,
    schedule_product_name character varying(255),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    UNIQUE(carrier_id, crm_product_type, schedule_product_code)
);

CREATE TABLE public.compensation_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    carrier_product_mapping_id uuid NOT NULL REFERENCES public.carrier_product_mappings(id) ON DELETE CASCADE,
    contract_level numeric NOT NULL,
    min_age integer NOT NULL,
    max_age integer NOT NULL,
    term_years integer,
    product_variant character varying(50),
    agency_comp_percent numeric NOT NULL,
    advance_months integer NOT NULL,
    effective_start_date date DEFAULT CURRENT_DATE,
    effective_end_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE INDEX idx_comp_schedules_lookup ON public.compensation_schedules (carrier_product_mapping_id, contract_level, term_years, product_variant);
`;
}

fs.writeFileSync('migrations/001_initial_schema.sql', schema);
fs.writeFileSync('db/schema.sql', schema);
console.log('[OK] Canonical Schema rebuilt strictly as baseline.');


// ---------------------------------------------------------
// 2. Vercel-Mock & Actor_User_Id Purge Script
// ---------------------------------------------------------
function walkDir(dir, callback) {
    fs.readdirSync(dir).forEach(f => {
        let dirPath = path.join(dir, f);
        if (fs.statSync(dirPath).isDirectory()) {
            walkDir(dirPath, callback);
        } else {
            callback(dirPath);
        }
    });
}

const targetDirs = ['./app/api', './lib/services', './lib/repositories'];
let mockFilesReplaced = 0;
let auditFilesReplaced = 0;

targetDirs.forEach(dir => {
    if (!fs.existsSync(dir)) return;
    walkDir(dir, function(filePath) {
        if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return;
        
        let content = fs.readFileSync(filePath, 'utf8');
        let originalContent = content;
        
        // Fix actor_user_id
        if (content.includes('actor_user_id')) {
            content = content.replace(/actor_user_id/g, 'user_id');
        }

        // Replace imports
        if (content.includes('vercel-mock')) {
            content = content.replace(/import\s*\{\s*sql\s*,\s*db\s*\}\s*from\s*['"][^'"]+vercel-mock['"];/g, "import { pool as db, pool } from '@/lib/db/pool';");
            content = content.replace(/import\s*\{\s*sql\s*\}\s*from\s*['"][^'"]+vercel-mock['"];/g, "import { pool } from '@/lib/db/pool';");
            
            // Replace await sql`SELECT * ...` -> await pool.query(`...`, [...])
            content = content.replace(/await sql`([\s\S]*?)`/g, (match, query) => {
                let i = 1;
                let vals = [];
                let hasEmbeddedParams = false;
                
                let newQuery = query.replace(/\$\{([^}]+)\}/g, (m, val) => {
                    hasEmbeddedParams = true;
                    vals.push(val);
                    return `$${i++}`;
                });
                
                if (hasEmbeddedParams) {
                    return `await pool.query(\`${newQuery}\`, [${vals.join(', ')}])`;
                } else {
                    return `await pool.query(\`${newQuery}\`)`;
                }
            });
            
            // Re-bind exact matches for .rows if they didn't destruct
            // If they did const { rows } = await pool.query, that natively works the same!
        }

        if (content !== originalContent) {
            fs.writeFileSync(filePath, content);
            mockFilesReplaced++;
        }
    });
});

console.log(`[OK] Replaced mock usages and audit references in ${mockFilesReplaced} active files.`);

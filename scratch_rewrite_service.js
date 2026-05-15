const q = `
WITH primary_memberships AS (
    SELECT DISTINCT ON (user_id) user_id, organization_id, manager_id
    FROM organization_memberships
    WHERE is_active = true
    ORDER BY user_id, is_primary DESC, created_at DESC
),
scoped_users AS (
    SELECT 'GLOBAL' as scope_type, NULL::uuid as organization_id, NULL::uuid as target_user_id, u.id as agent_id FROM users u WHERE u.role IN ('AGENT', 'MANAGER')
    UNION ALL
    SELECT 'ORG' as scope_type, om.organization_id, NULL::uuid as target_user_id, u.id as agent_id FROM users u INNER JOIN primary_memberships om ON u.id = om.user_id WHERE u.role IN ('AGENT', 'MANAGER')
    UNION ALL
    SELECT 'MANAGER' as scope_type, om.organization_id, u.manager_id as target_user_id, u.id as agent_id FROM users u INNER JOIN primary_memberships om ON u.id = om.user_id WHERE u.role IN ('AGENT', 'MANAGER') AND u.manager_id IS NOT NULL
    UNION ALL
    SELECT 'AGENT' as scope_type, om.organization_id, u.id as target_user_id, u.id as agent_id FROM users u INNER JOIN primary_memberships om ON u.id = om.user_id WHERE u.role IN ('AGENT', 'MANAGER')
),
policy_metrics AS (
    SELECT 
        su.scope_type,
        su.organization_id,
        su.target_user_id,
        p.carrier_id,
        COUNT(p.id) as issued_policies,
        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE', 'LAPSED', 'CANCELLED') THEN 1 END) as placed_policies,
        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_in_force,
        COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as lapsed_policies,
        COUNT(CASE WHEN p.retention_status = 'CANCELLED' THEN 1 END) as cancelled_policies,
        SUM(COALESCE(p.annual_premium, 0)) as annual_premium_total,
        SUM(COALESCE(p.face_amount, 0)) as face_amount_total,
        
        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1 - INTERVAL '30 days' THEN 1 END) as eligible_30,
        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1 - INTERVAL '30 days' THEN 1 END) as retained_30,
        
        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1 - INTERVAL '60 days' THEN 1 END) as eligible_60,
        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1 - INTERVAL '60 days' THEN 1 END) as retained_60,
        
        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1 - INTERVAL '90 days' THEN 1 END) as eligible_90,
        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1 - INTERVAL '90 days' THEN 1 END) as retained_90,
        
        COUNT(DISTINCT su.agent_id) as active_producer_count
    FROM scoped_users su
    INNER JOIN policies p ON su.agent_id = p.agent_id
    GROUP BY GROUPING SETS (
        (su.scope_type, su.organization_id, su.target_user_id),
        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
    )
),
commission_metrics AS (
    SELECT 
        su.scope_type,
        su.organization_id,
        su.target_user_id,
        p.carrier_id,
        SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
        SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission
    FROM policy_commissions pc
    INNER JOIN policies p ON pc.policy_id = p.id
    INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
    GROUP BY GROUPING SETS (
        (su.scope_type, su.organization_id, su.target_user_id),
        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
    )
),
chargeback_metrics AS (
    SELECT
        su.scope_type,
        su.organization_id,
        su.target_user_id,
        p.carrier_id,
        COUNT(DISTINCT cc.id) as chargeback_case_count,
        SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as total_reversal_amount,
        SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as total_recovered_amount,
        SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) - SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as outstanding_chargeback_amount
    FROM chargeback_cases cc
    INNER JOIN policies p ON cc.policy_id = p.id
    LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
    INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
    GROUP BY GROUPING SETS (
        (su.scope_type, su.organization_id, su.target_user_id),
        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
    )
),
spend_metrics AS (
    SELECT 
        su.scope_type,
        su.organization_id,
        su.target_user_id,
        NULL::uuid as carrier_id,
        SUM(COALESCE(pma.spend_amount, 0)) as allocated_ad_spend
    FROM paid_media_allocations pma
    INNER JOIN scoped_users su ON pma.target_user_id = su.agent_id
    GROUP BY su.scope_type, su.organization_id, su.target_user_id
)
SELECT 
    pm.scope_type, pm.organization_id, pm.target_user_id, pm.carrier_id,
    pm.issued_policies, pm.placed_policies, pm.active_in_force, pm.lapsed_policies, pm.cancelled_policies,
    pm.annual_premium_total, pm.face_amount_total,
    COALESCE(cm.gross_commission, 0) as gross_commission,
    COALESCE(cm.paid_commission, 0) as paid_commission,
    COALESCE(cbm.total_reversal_amount, 0) as total_reversal_amount,
    COALESCE(cbm.total_recovered_amount, 0) as total_recovered_amount,
    COALESCE(cbm.outstanding_chargeback_amount, 0) as outstanding_chargeback_amount,
    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0) as net_after_chargebacks,
    COALESCE(sm.allocated_ad_spend, 0) as allocated_ad_spend,
    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0) - COALESCE(sm.allocated_ad_spend, 0) as net_after_chargebacks_and_spend,
    
    CASE WHEN pm.eligible_30 > 0 THEN CAST(pm.retained_30 AS NUMERIC) / pm.eligible_30 ELSE 0 END as persistency_30,
    CASE WHEN pm.eligible_60 > 0 THEN CAST(pm.retained_60 AS NUMERIC) / pm.eligible_60 ELSE 0 END as persistency_60,
    CASE WHEN pm.eligible_90 > 0 THEN CAST(pm.retained_90 AS NUMERIC) / pm.eligible_90 ELSE 0 END as persistency_90,
    
    COALESCE(cbm.chargeback_case_count, 0) as chargeback_case_count,
    CASE WHEN pm.placed_policies > 0 THEN CAST(COALESCE(cbm.chargeback_case_count, 0) AS NUMERIC) / pm.placed_policies ELSE 0 END as chargeback_case_rate,
    CASE WHEN cm.gross_commission > 0 THEN CAST(COALESCE(cbm.total_reversal_amount, 0) AS NUMERIC) / cm.gross_commission ELSE 0 END as chargeback_reversal_rate,
    
    pm.active_producer_count
FROM policy_metrics pm
LEFT JOIN commission_metrics cm ON 
    pm.scope_type = cm.scope_type AND 
    pm.organization_id IS NOT DISTINCT FROM cm.organization_id AND 
    pm.target_user_id IS NOT DISTINCT FROM cm.target_user_id AND
    pm.carrier_id IS NOT DISTINCT FROM cm.carrier_id
LEFT JOIN chargeback_metrics cbm ON 
    pm.scope_type = cbm.scope_type AND 
    pm.organization_id IS NOT DISTINCT FROM cbm.organization_id AND 
    pm.target_user_id IS NOT DISTINCT FROM cbm.target_user_id AND
    pm.carrier_id IS NOT DISTINCT FROM cbm.carrier_id
LEFT JOIN spend_metrics sm ON 
    pm.scope_type = sm.scope_type AND 
    pm.organization_id IS NOT DISTINCT FROM sm.organization_id AND 
    pm.target_user_id IS NOT DISTINCT FROM sm.target_user_id AND
    pm.carrier_id IS NULL AND sm.carrier_id IS NULL
`;

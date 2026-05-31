#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Nextiva Call Report CLI Importer
// ─────────────────────────────────────────────────────────────────────────────
// Usage:
//   node scripts/import-nextiva.js --file ./path/to/file.csv --mode dry-run
//   node scripts/import-nextiva.js --file ./path/to/file.csv --mode commit
//   node scripts/import-nextiva.js --rollback <batch-id>
//
// Requires: .env.local with DATABASE_URL
// ─────────────────────────────────────────────────────────────────────────────

'use strict';

require('dotenv').config({ path: '.env.local' });
const Papa = require('papaparse');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// ── CLI Argument Parsing ─────────────────────────────────────────────────────
function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = { file: null, mode: null, rollback: null };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--file' && args[i + 1]) {
      parsed.file = args[++i];
    } else if (args[i] === '--mode' && args[i + 1]) {
      parsed.mode = args[++i];
    } else if (args[i] === '--rollback' && args[i + 1]) {
      parsed.rollback = args[++i];
    }
  }

  return parsed;
}

// ── Validation ───────────────────────────────────────────────────────────────
function validateArgs(parsed) {
  if (parsed.rollback) return; // rollback mode, no file needed

  if (!parsed.file) {
    console.error('❌ Missing --file <path>');
    process.exit(1);
  }
  if (!['dry-run', 'commit'].includes(parsed.mode)) {
    console.error('❌ Missing or invalid --mode (must be "dry-run" or "commit")');
    process.exit(1);
  }
  if (!fs.existsSync(parsed.file)) {
    console.error(`❌ File not found: ${parsed.file}`);
    process.exit(1);
  }
}

// ── Phone / DID normalization ────────────────────────────────────────────────
function normalizePhone(phone) {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `1${digits}`;
  return digits;
}

function normalizeDid(did) {
  if (!did) return '';
  const normalized = normalizePhone(did);
  if (normalized.startsWith('1') && normalized.length === 11) return normalized;
  return normalized;
}

// ── Name classification ──────────────────────────────────────────────────────
const QUEUE_NAMES = new Set(['mcf', 'q pacific life', 'new business 3min buffer']);
const SYSTEM_NAMES = new Set(['voice portal', 'service']);
const NEXTIVA_SYSTEM_PATTERN = /^SR\^TeamNode/;

function normalizeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function classifyLegName(name, dbCarriers) {
  if (!name || name.trim() === '') return 'EMPTY';
  const lower = name.toLowerCase().trim();
  if (lower.startsWith('call flow')) return 'CALL_FLOW';
  if (QUEUE_NAMES.has(lower)) return 'QUEUE_OR_RING_GROUP';
  if (SYSTEM_NAMES.has(lower)) return 'SYSTEM';
  if (NEXTIVA_SYSTEM_PATTERN.test(name)) return 'NEXTIVA_INTERNAL_SYSTEM';

  const normalizedInput = normalizeName(name);
  const isCarrier = dbCarriers.some(c => {
    const cName = (c.name || '').toLowerCase();
    if (cName === lower) return true;
    if (normalizeName(c.name || '') === normalizedInput) return true;
    const validAliases = (c.aliases || []).filter(a => typeof a === 'string' && a.trim() !== '');
    if (validAliases.some(a => a.toLowerCase() === lower)) return true;
    if (validAliases.some(a => normalizeName(a) === normalizedInput)) return true;
    return false;
  });
  if (isCarrier) return 'CARRIER_LINE';
  return 'AGENT';
}

// ── Session Reconstruction ───────────────────────────────────────────────────
function reconstructSessions(legs, dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships, dbRegistry, timeWindowMinutes = 10) {
  // 1. Identify anchors
  const anchors = legs.filter(leg => {
    const nameClass = classifyLegName(leg.name, dbCarriers);
    const isCallFlow = nameClass === 'CALL_FLOW';
    const isQueue = nameClass === 'QUEUE_OR_RING_GROUP';
    const isExternal = (leg.internal || '').toLowerCase() === 'no';
    const isInbound =
      (leg.direction || '').toLowerCase() === 'inbound' ||
      (leg.direction || '').toLowerCase() === 'terminating' ||
      (leg.call_type || '').toLowerCase().includes('inbound');
    if (isCallFlow && isExternal && isInbound) return true;
    if (isQueue && isInbound) return true;
    return false;
  });

  // Deduplicate anchors
  const anchorMap = new Map();
  for (const A of anchors) {
    const key = `${normalizePhone(A.from)}__${A.time}`;
    const existing = anchorMap.get(key);
    if (!existing) {
      anchorMap.set(key, A);
    } else {
      const existingClass = classifyLegName(existing.name, dbCarriers);
      const newClass = classifyLegName(A.name, dbCarriers);
      if (newClass === 'CALL_FLOW' && existingClass !== 'CALL_FLOW') {
        anchorMap.set(key, A);
      }
      if (newClass === 'CALL_FLOW' && existingClass === 'CALL_FLOW' && A.duration > existing.duration) {
        anchorMap.set(key, A);
      }
    }
  }
  const dedupedAnchors = Array.from(anchorMap.values());

  const timeWindowMs = timeWindowMinutes * 60 * 1000;
  const sessions = [];
  const uniqueCallersSet = new Set();

  for (const A of dedupedAnchors) {
    const A_start = new Date(A.time).getTime();
    const A_end = A_start + A.duration * 1000;
    const caller_phone = normalizePhone(A.from);
    const to_did = normalizeDid(A.to);

    // Find matching legs
    const sessionLegs = legs.filter(L => {
      const legPhone = normalizePhone(L.from);
      if (legPhone !== caller_phone) return false;
      const L_start = new Date(L.time).getTime();
      const L_end = L_start + L.duration * 1000;
      if (Math.abs(L_start - A_start) > timeWindowMs) return false;
      if (L_start < A_start - 5000) return false;
      if (L_end > A_end + 5000) return false;
      return true;
    });

    // Ambiguity check
    let isAmbiguous = false;
    for (const otherA of dedupedAnchors) {
      if (otherA === A) continue;
      const otherPhone = normalizePhone(otherA.from);
      if (otherPhone !== caller_phone) continue;
      const otherA_start = new Date(otherA.time).getTime();
      const otherA_end = otherA_start + otherA.duration * 1000;
      if (otherA_start <= A_end + 5000 && A_start <= otherA_end + 5000) {
        isAmbiguous = true;
      }
    }

    // Resolve Carrier & Source Registry Match
    let carrierId = null;
    let carrierName = null;
    let didLabel = null;
    let registryId = null;
    let sourceType = 'UNKNOWN_REVIEW';
    let includeInPaidMediaCpa = false;
    let includeInAgentActivity = true;
    let includeInCloseRate = false;

    const registryMatch = dbRegistry.find(r =>
      r.did_number_normalized === to_did ||
      r.did_number_e164 === to_did ||
      (to_did.startsWith('1') && to_did.substring(1) === r.did_number_normalized) ||
      (r.did_number_normalized && r.did_number_normalized.startsWith('1') && r.did_number_normalized.substring(1) === to_did)
    );

    if (registryMatch) {
      registryId = registryMatch.id;
      sourceType = registryMatch.source_type;
      includeInPaidMediaCpa = registryMatch.include_in_paid_media_cpa;
      includeInAgentActivity = registryMatch.include_in_agent_activity;
      includeInCloseRate = registryMatch.include_in_close_rate;
      if (registryMatch.carrier_id) {
        carrierId = registryMatch.carrier_id;
        carrierName = registryMatch.carrier_name;
      }
      if (registryMatch.did_label) {
        didLabel = registryMatch.did_label;
      }
    } else {
      const flowLower = (A.name || '').toLowerCase();
      const didClean = to_did.replace(/\D/g, '');
      if (flowLower.includes('mcf') || didClean === '8009762425' || didClean === '18009762425') {
        sourceType = 'INTERNAL_MCF';
      }
    }

    // Standard DID mapping fallback
    if (!carrierId) {
      const didMatch = dbInventory.find(i => i.did_number_normalized === to_did);
      if (didMatch) {
        didLabel = didLabel || didMatch.label;
        carrierId = didMatch.carrier_id;
        if (!carrierId && didLabel) {
          const parts = didLabel.split(' - ');
          if (parts.length >= 2) {
            const extractedName = parts[1].trim().toLowerCase();
            const c = dbCarriers.find(cr =>
              cr.name.toLowerCase() === extractedName ||
              (cr.aliases && cr.aliases.some(a => a.toLowerCase() === extractedName))
            );
            if (c) {
              carrierId = c.id;
              carrierName = c.name;
            }
          }
        }
        if (carrierId) {
          const c = dbCarriers.find(cr => cr.id === carrierId);
          carrierName = c ? c.name : (carrierName || 'Unknown');
        }
      }
    }

    // Call Flow Name matching fallback
    if (!carrierId) {
      const flowNameClean = A.name.replace(/^call flow\s*/i, '').trim().toLowerCase();
      const aliasMatch = dbCarriers.find(c => {
        const cName = (c.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const flowName = flowNameClean.replace(/[^a-z0-9]/g, '');
        const validAliases = (c.aliases || []).filter(a => typeof a === 'string' && a.trim() !== '');
        return cName.includes(flowName) || flowName.includes(cName) ||
          (validAliases.length > 0 && validAliases.some(a => {
            const aName = (a || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return aName.includes(flowName) || flowName.includes(aName);
          }));
      });
      if (aliasMatch) {
        carrierId = aliasMatch.id;
        carrierName = aliasMatch.name;
      }
    }

    // Agent resolution
    const agentLegs = sessionLegs.filter(L => {
      const nameClass = classifyLegName(L.name, dbCarriers);
      return nameClass === 'AGENT' && L.name && L.name.trim() !== '';
    });

    let matchedAgentName = '';
    let agentId = null;
    let orgId = null;
    let managerId = null;
    let membershipRole = null;
    let confidence = 'HIGH';
    let needsReview = isAmbiguous || !carrierId || !registryMatch;
    let answered = false;
    let durationSeconds = A.duration;

    if (!registryMatch) confidence = 'LOW';

    if (agentLegs.length > 0) {
      const answeredLegs = agentLegs.filter(L => (L.answered || '').toLowerCase() === 'yes' && L.duration > 0);
      let selectedLeg = agentLegs[0];
      if (answeredLegs.length > 0) {
        selectedLeg = answeredLegs.reduce((max, curr) => curr.duration > max.duration ? curr : max, answeredLegs[0]);
      }
      matchedAgentName = selectedLeg.name;
      answered = (selectedLeg.answered || '').toLowerCase() === 'yes' && selectedLeg.duration > 0;
      durationSeconds = Math.max(...sessionLegs.map(l => l.duration));

      // Match CRM user
      const userClean = matchedAgentName.trim().toLowerCase();
      const directUser = dbUsers.find(u =>
        `${u.first_name} ${u.last_name}`.toLowerCase() === userClean ||
        u.first_name.toLowerCase() === userClean
      );
      const aliasUser = dbAliases.find(a => a.alias_name.toLowerCase() === userClean);
      const resolvedUserId = (directUser && directUser.id) || (aliasUser && aliasUser.user_id) || null;

      if (resolvedUserId) {
        agentId = resolvedUserId;
        const memberships = dbMemberships.filter(m => m.user_id === resolvedUserId);
        if (memberships.length === 1) {
          orgId = memberships[0].organization_id;
          managerId = memberships[0].reports_to_user_id;
          membershipRole = memberships[0].membership_role;
        } else {
          orgId = null;
          needsReview = true;
          confidence = 'MEDIUM';
        }
      } else {
        needsReview = true;
        confidence = 'LOW';
      }
    } else {
      needsReview = true;
      confidence = 'LOW';
    }

    // Deduplication
    const repeatKey = `${caller_phone}_${carrierId}`;
    const isRepeat = uniqueCallersSet.has(repeatKey);
    uniqueCallersSet.add(repeatKey);
    const isUnique = !isRepeat;

    // Qualified criteria
    const isQualified = answered && isUnique && durationSeconds >= 60 && !needsReview;

    sessions.push({
      anchor: A,
      caller_phone,
      did: to_did,
      did_label: didLabel,
      carrier_id: carrierId,
      carrier_name: carrierName || 'Unmatched Carrier',
      call_start_time: new Date(A.time).toISOString(),
      call_end_time: new Date(A_end).toISOString(),
      call_date: new Date(A.time).toISOString().split('T')[0],
      session_key: `${caller_phone}_${A.time}`,
      legs: sessionLegs,
      agent_name: matchedAgentName || 'Unmatched Agent',
      agent_id: agentId,
      organization_id: orgId,
      manager_id: managerId,
      membership_role: membershipRole,
      answered,
      duration_seconds: durationSeconds,
      is_unique_caller: isUnique,
      is_repeat_call: isRepeat,
      is_qualified_call: isQualified,
      needs_review: needsReview,
      confidence,
      call_source_registry_id: registryId,
      source_type: sourceType,
      include_in_paid_media_cpa: includeInPaidMediaCpa,
      include_in_agent_activity: includeInAgentActivity,
      include_in_close_rate: includeInCloseRate
    });
  }

  return sessions;
}

// ── Reference Data Queries ───────────────────────────────────────────────────
async function loadReferenceData(client) {
  const t0 = Date.now();

  const { rows: dbCarriers } = await client.query(`
    SELECT c.id, c.name, COALESCE(array_agg(ca.alias), '{}') as aliases
    FROM carriers c
    LEFT JOIN paid_media_carrier_aliases ca ON c.id = ca.carrier_id AND ca.is_active = true
    GROUP BY c.id, c.name
  `);

  const { rows: dbInventory } = await client.query(`
    SELECT did_number_normalized, carrier_id, did_label as label
    FROM carrier_did_inventory
    WHERE is_active = true
  `);

  const { rows: dbUsers } = await client.query(`
    SELECT id, first_name, last_name, email
    FROM users
    WHERE email NOT LIKE '%deleted_%'
  `);

  const { rows: dbAliases } = await client.query(`
    SELECT user_id, organization_id, alias_name
    FROM agent_dialer_aliases
    WHERE is_active = true
  `);

  const { rows: dbMemberships } = await client.query(`
    SELECT user_id, organization_id, reports_to_user_id, membership_role
    FROM organization_memberships
    WHERE is_active = true AND is_primary = true
  `);

  const { rows: dbRegistry } = await client.query(`
    SELECT id, source_name, source_type, did_number_normalized, did_number_e164,
           did_label, call_flow_name, queue_name, carrier_id, carrier_name,
           organization_id, owner_type, cost_model, include_in_paid_media_cpa,
           include_in_agent_activity, include_in_close_rate
    FROM call_source_registry
    WHERE is_active = true
  `);

  console.log(`  ⏱  Reference data loaded in ${Date.now() - t0}ms`);
  console.log(`     Carriers: ${dbCarriers.length}  |  DID Inventory: ${dbInventory.length}  |  Users: ${dbUsers.length}`);
  console.log(`     Aliases: ${dbAliases.length}  |  Memberships: ${dbMemberships.length}  |  Registry: ${dbRegistry.length}`);

  return { dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships, dbRegistry };
}

// ── CSV Parsing ──────────────────────────────────────────────────────────────
function parseCSV(filePath) {
  const t0 = Date.now();
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });

  if (parsed.errors.length > 0) {
    console.warn(`⚠  CSV parsing warnings: ${parsed.errors.length}`);
    parsed.errors.slice(0, 5).forEach(e => console.warn(`   ${e.type}: ${e.message} (row ${e.row})`));
  }

  // Normalize column names (same as API routes)
  const legs = parsed.data.map(r => ({
    call_type: r['Call Type'] || r.call_type || '',
    name: r['Name'] || r.name || '',
    time: r['Time'] || r.time || '',
    duration: parseFloat(r['Duration'] || r.duration || '0'),
    direction: r['Direction'] || r.direction || '',
    answered: r['Answered'] || r.answered || '',
    state: r['State'] || r.state || '',
    from: r['From'] || r.from || '',
    to: r['To'] || r.to || '',
    internal: r['Internal'] || r.internal || '',
    external: r['External'] || r.external || ''
  }));

  console.log(`  ⏱  CSV parsed in ${Date.now() - t0}ms  |  ${legs.length} rows`);
  return legs;
}

// ── Dry-Run ──────────────────────────────────────────────────────────────────
async function dryRun(filePath, pool) {
  const totalStart = Date.now();
  const filename = path.basename(filePath);

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║           NEXTIVA IMPORT — DRY-RUN PREVIEW             ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`📄 File: ${filePath}`);

  // 1. Parse CSV
  const legs = parseCSV(filePath);
  if (legs.length === 0) {
    console.log('❌ No rows found. Aborting.');
    return;
  }

  // 2. Load reference data
  const client = await pool.connect();
  try {
    const refs = await loadReferenceData(client);

    // 3. Reconstruct sessions
    const t0 = Date.now();
    const sessions = reconstructSessions(
      legs, refs.dbCarriers, refs.dbInventory,
      refs.dbUsers, refs.dbAliases, refs.dbMemberships, refs.dbRegistry
    );
    console.log(`  ⏱  Session reconstruction in ${Date.now() - t0}ms`);

    // 4. Compute summary stats
    const unmatchedCarriersMap = new Map();
    const unmatchedAgentsMap = new Map();
    const uniqueCallersSet = new Set();
    let qualifiedCalls = 0;
    let googleAdsSessions = 0;
    let internalMcfSessions = 0;
    let unclassifiedSessions = 0;
    let excludedFromCpa = 0;
    let eligibleForAgentCpa = 0;

    sessions.forEach(s => {
      if (s.source_type === 'PAID_MEDIA_GOOGLE_ADS') googleAdsSessions++;
      else if (s.source_type === 'INTERNAL_MCF' || s.source_type === 'EXISTING_CLIENT_SERVICE') internalMcfSessions++;
      else if (s.source_type === 'UNKNOWN_REVIEW') unclassifiedSessions++;

      if (!s.include_in_paid_media_cpa) excludedFromCpa++;
      if (s.include_in_paid_media_cpa && s.is_qualified_call && s.agent_id) eligibleForAgentCpa++;

      if (!s.carrier_id) {
        const key = s.did || s.anchor.name;
        unmatchedCarriersMap.set(key, (unmatchedCarriersMap.get(key) || 0) + 1);
      }
      if (s.needs_review && s.agent_name && s.agent_name !== 'Unmatched Agent') {
        unmatchedAgentsMap.set(s.agent_name, (unmatchedAgentsMap.get(s.agent_name) || 0) + 1);
      }
      uniqueCallersSet.add(s.caller_phone);
      if (s.is_qualified_call) qualifiedCalls++;
    });

    // Date range
    const times = legs.map(l => new Date(l.time).getTime()).filter(t => !isNaN(t));
    const dateMin = times.length > 0 ? new Date(Math.min(...times)).toISOString() : 'N/A';
    const dateMax = times.length > 0 ? new Date(Math.max(...times)).toISOString() : 'N/A';

    // 5. Print summary
    console.log('\n┌──────────────────────────────────────────────────────────┐');
    console.log('│                   DRY-RUN SUMMARY                       │');
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log(`│  CSV Rows Parsed:         ${String(legs.length).padStart(8)}`);
    console.log(`│  Sessions Reconstructed:  ${String(sessions.length).padStart(8)}`);
    console.log(`│  Unique Callers:          ${String(uniqueCallersSet.size).padStart(8)}`);
    console.log(`│  Qualified Calls:         ${String(qualifiedCalls).padStart(8)}`);
    console.log(`│  Date Range:              ${dateMin.split('T')[0]} → ${dateMax.split('T')[0]}`);
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log('│  SOURCE CLASSIFICATION                                  │');
    console.log(`│    Google Ads Sessions:   ${String(googleAdsSessions).padStart(8)}`);
    console.log(`│    Internal MCF:          ${String(internalMcfSessions).padStart(8)}`);
    console.log(`│    Unclassified / Review: ${String(unclassifiedSessions).padStart(8)}`);
    console.log(`│    Excluded from CPA:     ${String(excludedFromCpa).padStart(8)}`);
    console.log(`│    Eligible for Agent CPA:${String(eligibleForAgentCpa).padStart(8)}`);
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log('│  PROJECTED INSERTS                                      │');
    console.log(`│    call_import_batches:        1`);
    console.log(`│    call_import_rows:       ${String(legs.length).padStart(8)}`);
    console.log(`│    call_facts:             ${String(sessions.length).padStart(8)}`);

    if (unmatchedCarriersMap.size > 0) {
      console.log('├──────────────────────────────────────────────────────────┤');
      console.log(`│  UNMATCHED CARRIERS (${unmatchedCarriersMap.size} total, top 10):`);
      const sortedCarriers = [...unmatchedCarriersMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      sortedCarriers.forEach(([key, count]) => {
        console.log(`│    ${key.substring(0, 40).padEnd(40)} ${String(count).padStart(4)}x`);
      });
    }

    if (unmatchedAgentsMap.size > 0) {
      console.log('├──────────────────────────────────────────────────────────┤');
      console.log(`│  UNMATCHED AGENTS (${unmatchedAgentsMap.size} total, top 10):`);
      const sortedAgents = [...unmatchedAgentsMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      sortedAgents.forEach(([key, count]) => {
        console.log(`│    ${key.substring(0, 40).padEnd(40)} ${String(count).padStart(4)}x`);
      });
    }

    const elapsed = ((Date.now() - totalStart) / 1000).toFixed(2);
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log(`│  Total elapsed: ${elapsed}s`);
    console.log('└──────────────────────────────────────────────────────────┘');
    console.log('\n✅ Dry-run complete. No data was written to the database.\n');
  } finally {
    client.release();
  }
}

// ── Commit ───────────────────────────────────────────────────────────────────
async function commitImport(filePath, pool) {
  const totalStart = Date.now();
  const filename = path.basename(filePath);
  const sourceSystem = 'Nextiva / Dialer';

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║           NEXTIVA IMPORT — COMMIT MODE                  ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`📄 File: ${filePath}`);

  // 1. Parse CSV
  const legs = parseCSV(filePath);
  if (legs.length === 0) {
    console.log('❌ No rows found. Aborting.');
    return;
  }

  // 2. Connect & begin transaction
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('  🔒 Transaction started');

    // 3. Load reference data
    const refs = await loadReferenceData(client);

    // 4. Date range
    const times = legs.map(l => new Date(l.time).getTime()).filter(t => !isNaN(t));
    const minTime = times.length > 0 ? new Date(Math.min(...times)).toISOString() : new Date().toISOString();
    const maxTime = times.length > 0 ? new Date(Math.max(...times)).toISOString() : new Date().toISOString();

    // 5. Insert batch record (use admin user ID for CLI imports)
    const adminRes = await client.query(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`);
    if (adminRes.rows.length === 0) throw new Error('No ADMIN user found in users table');
    const uploadedByUserId = adminRes.rows[0].id;
    const batchRes = await client.query(`
      INSERT INTO call_import_batches (
        source_system, uploaded_by_user_id, original_filename,
        row_count, valid_row_count, invalid_row_count, duplicate_row_count,
        date_min, date_max, status
      ) VALUES ($1, $2, $3, $4, $5, 0, 0, $6, $7, 'COMMITTED')
      RETURNING id
    `, [sourceSystem, uploadedByUserId, filename, legs.length, legs.length, minTime, maxTime]);

    const batchId = batchRes.rows[0].id;
    console.log(`  📦 Batch created: ${batchId}`);

    // 6. Insert raw rows (chunked by 1000)
    const rowChunkSize = 1000;
    let rowsInserted = 0;
    for (let i = 0; i < legs.length; i += rowChunkSize) {
      const chunk = legs.slice(i, i + rowChunkSize);
      const values = [];
      const placeholders = [];
      chunk.forEach((leg, idx) => {
        const offset = idx * 15;
        placeholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, $${offset+8}, $${offset+9}, $${offset+10}, $${offset+11}, $${offset+12}, $${offset+13}, $${offset+14}, $${offset+15}, 'VALID')`);
        values.push(
          batchId, JSON.stringify(leg), leg.call_type, leg.name, leg.time,
          leg.duration, leg.direction, leg.answered, leg.state, leg.from,
          normalizePhone(leg.from), leg.to, normalizeDid(leg.to), leg.internal, leg.external
        );
      });
      await client.query(`
        INSERT INTO call_import_rows (
          import_batch_id, raw_row_json, call_type, name, time, duration_seconds,
          direction, answered, state, from_phone_raw, from_phone_normalized,
          to_raw, to_normalized, internal, external, validation_status
        ) VALUES ${placeholders.join(', ')}
      `, values);
      rowsInserted += chunk.length;
      process.stdout.write(`\r  📝 Import rows: ${rowsInserted}/${legs.length}`);
    }
    console.log('');

    // 7. Reconstruct sessions
    const t0 = Date.now();
    const sessions = reconstructSessions(
      legs, refs.dbCarriers, refs.dbInventory,
      refs.dbUsers, refs.dbAliases, refs.dbMemberships, refs.dbRegistry
    );
    console.log(`  ⏱  Session reconstruction: ${sessions.length} sessions in ${Date.now() - t0}ms`);

    // 8. Insert call_facts (chunked by 1000, deduplicated by session key)
    let factsInserted = 0;
    let factsDeduped = 0;
    const factChunkSize = 1000;
    for (let i = 0; i < sessions.length; i += factChunkSize) {
      const chunk = sessions.slice(i, i + factChunkSize);
      const values = [];
      const placeholders = [];
      chunk.forEach((s, idx) => {
        const offset = idx * 29;
        placeholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, $${offset+8}, $${offset+9}, $${offset+10}, $${offset+11}, $${offset+12}, $${offset+13}, $${offset+14}, $${offset+15}, $${offset+16}, $${offset+17}, $${offset+18}, $${offset+19}, $${offset+20}, $${offset+21}, $${offset+22}, $${offset+23}, $${offset+24}, $${offset+25}, 60, $${offset+26}, $${offset+27}, $${offset+28}, $${offset+29})`);
        values.push(
          sourceSystem, batchId, s.session_key, s.call_date, s.call_start_time,
          s.call_end_time, s.caller_phone, s.did, s.did_label, s.carrier_id,
          s.carrier_name, s.anchor.name, s.anchor.name, s.agent_id, s.agent_name,
          s.agent_id ? 'DIRECT_NAME' : 'UNMATCHED', s.organization_id, s.manager_id,
          s.duration_seconds, s.answered, !s.answered, false, s.is_unique_caller,
          s.is_repeat_call, s.is_qualified_call, s.needs_review, s.confidence,
          s.call_source_registry_id, s.source_type
        );
      });
      const insertResult = await client.query(`
        INSERT INTO call_facts (
          source_system, import_batch_id, call_session_key, call_date,
          call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
          did_label, carrier_id, carrier_name, queue_name, call_flow_name,
          agent_id, agent_name_raw, agent_match_method, organization_id, manager_id,
          duration_seconds, answered, missed, abandoned, is_unique_caller,
          is_repeat_call, is_qualified_call, qualification_threshold_seconds, needs_review, confidence,
          call_source_registry_id, source_type
        ) VALUES ${placeholders.join(', ')}
        ON CONFLICT (call_session_key) DO NOTHING
      `, values);
      const chunkInserted = insertResult.rowCount || 0;
      factsInserted += chunkInserted;
      factsDeduped += (chunk.length - chunkInserted);
      process.stdout.write(`\r  📊 Call facts: ${factsInserted} inserted, ${factsDeduped} deduped / ${sessions.length} total`);
    }
    console.log('');

    // 9. Spend allocation
    console.log('  💰 Running proportional spend allocation...');
    let spendAllocationsCreated = 0;

    const { rows: dailyGroups } = await client.query(`
      SELECT DISTINCT carrier_id, call_date::text as call_date
      FROM call_facts
      WHERE import_batch_id = $1 AND carrier_id IS NOT NULL
    `, [batchId]);

    for (const dg of dailyGroups) {
      const cId = dg.carrier_id;
      const sDate = dg.call_date;

      const spendRes = await client.query(`
        SELECT COALESCE(SUM(sa.allocated_amount), 0)::float as spend
        FROM spend_allocations sa
        JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
        JOIN paid_media_campaign_mappings pcm ON
          (
            (sr.source_campaign_id = pcm.campaign_id AND pcm.campaign_id IS NOT NULL AND pcm.campaign_id != 'UNSPECIFIED')
            OR (sr.campaign_name = pcm.campaign_name AND pcm.campaign_name IS NOT NULL)
          )
        WHERE pcm.carrier_id = $1
          AND sr.spend_date = $2
          AND sa.allocation_basis = 'DIRECT_MATCH'
          AND pcm.status = 'ACTIVE'
      `, [cId, sDate]);

      const dailySpend = spendRes.rows[0].spend;
      if (dailySpend <= 0) continue;

      const qCallsRes = await client.query(`
        SELECT id, agent_id, organization_id,
               (SELECT id FROM paid_media_campaign_mappings pmcm
                WHERE pmcm.carrier_id = cf.carrier_id AND pmcm.status = 'ACTIVE' LIMIT 1) as paid_media_campaign_mapping_id
        FROM call_facts cf
        WHERE cf.import_batch_id = $1 AND cf.carrier_id = $2 AND cf.call_date = $3
          AND cf.is_qualified_call = true AND cf.needs_review = false
          AND cf.source_type = 'PAID_MEDIA_GOOGLE_ADS'
      `, [batchId, cId, sDate]);

      const totalQualified = qCallsRes.rows.length;

      if (totalQualified > 0) {
        const costPerCall = dailySpend / totalQualified;
        console.log(`     Carrier ${cId} on ${sDate}: $${dailySpend.toFixed(2)} / ${totalQualified} calls = $${costPerCall.toFixed(2)}/call`);

        const chunkValues = [];
        const chunkPlaceholders = [];
        qCallsRes.rows.forEach((call, idx) => {
          const targetOrgId = call.organization_id || '11111111-1111-1111-1111-111111111111';
          const offset = idx * 7;
          chunkPlaceholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, 'CALL_SHARE')`);
          chunkValues.push(call.id, sDate, cId, call.paid_media_campaign_mapping_id, call.agent_id, targetOrgId, costPerCall);
        });

        if (chunkValues.length > 0) {
          await client.query(`
            INSERT INTO call_spend_allocations (
              call_fact_id, spend_date, carrier_id,
              paid_media_campaign_mapping_id, agent_id,
              organization_id, allocated_spend, allocation_basis
            ) VALUES ${chunkPlaceholders.join(', ')}
          `, chunkValues);
          spendAllocationsCreated += qCallsRes.rows.length;
        }
      } else {
        console.log(`     ⚠  Carrier ${cId} on ${sDate}: $${dailySpend.toFixed(2)} with 0 qualified calls → Needs Review`);

        const mappingRes = await client.query(`
          SELECT id FROM paid_media_campaign_mappings
          WHERE carrier_id = $1 AND status = 'ACTIVE'
          LIMIT 1
        `, [cId]);
        const campaignMappingId = (mappingRes.rows[0] && mappingRes.rows[0].id) || null;

        // Generate UUID for review placeholder fact
        const reviewFactId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
          const r = Math.random() * 16 | 0;
          const v = c === 'x' ? r : (r & 0x3 | 0x8);
          return v.toString(16);
        });

        await client.query(`
          INSERT INTO call_facts (
            id, source_system, import_batch_id, call_session_key, call_date,
            call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
            duration_seconds, needs_review, call_status
          ) VALUES (
            $1, 'SYSTEM', $2, $3, $4,
            $5, $5, '0000000000', '0000000000', 0, true, 'NEEDS_REVIEW'
          ) ON CONFLICT (call_session_key) DO NOTHING
        `, [reviewFactId, batchId, `spend_review_${cId}_${sDate}`, sDate, `${sDate}T00:00:00Z`]);

        const factIdRes = await client.query(`
          SELECT id FROM call_facts WHERE call_session_key = $1
        `, [`spend_review_${cId}_${sDate}`]);
        const finalFactId = (factIdRes.rows[0] && factIdRes.rows[0].id) || reviewFactId;

        await client.query(`
          INSERT INTO call_spend_allocations (
            call_fact_id, spend_date, carrier_id,
            paid_media_campaign_mapping_id, agent_id,
            organization_id, allocated_spend, allocation_basis
          ) VALUES ($1, $2, $3, $4, NULL, '11111111-1111-1111-1111-111111111111', $5, 'UNALLOCATED_NO_CALLS')
        `, [finalFactId, sDate, cId, campaignMappingId, dailySpend]);
        spendAllocationsCreated++;
      }
    }

    // 10. Commit transaction
    await client.query('COMMIT');
    console.log('  🔓 Transaction committed');

    // 11. Print summary
    const elapsed = ((Date.now() - totalStart) / 1000).toFixed(2);
    console.log('\n┌──────────────────────────────────────────────────────────┐');
    console.log('│                   COMMIT SUMMARY                        │');
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log(`│  Batch ID:                ${batchId}`);
    console.log(`│  Rows Inserted:           ${String(rowsInserted).padStart(8)}`);
    console.log(`│  Facts Created:           ${String(factsInserted).padStart(8)}`);
    console.log(`│  Facts Deduped:           ${String(factsDeduped).padStart(8)}`);
    console.log(`│  Spend Allocations:       ${String(spendAllocationsCreated).padStart(8)}`);
    console.log(`│  Duration:                ${elapsed}s`);
    console.log('└──────────────────────────────────────────────────────────┘');
    console.log('\n✅ Commit complete. Data has been written to the database.\n');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Commit failed, transaction rolled back:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ── Rollback ─────────────────────────────────────────────────────────────────
async function rollbackBatch(batchId, pool) {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║           NEXTIVA IMPORT — ROLLBACK                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`🗑  Rolling back batch: ${batchId}`);

  const client = await pool.connect();
  try {
    // Verify batch exists
    const check = await client.query('SELECT id, original_filename, row_count, status FROM call_import_batches WHERE id = $1', [batchId]);
    if (check.rows.length === 0) {
      console.error(`❌ Batch not found: ${batchId}`);
      return;
    }

    const batch = check.rows[0];
    console.log(`  Found: ${batch.original_filename} (${batch.row_count} rows, status: ${batch.status})`);

    await client.query('BEGIN');
    // ON DELETE CASCADE handles call_import_rows, call_facts, call_spend_allocations
    await client.query('DELETE FROM call_import_batches WHERE id = $1', [batchId]);
    await client.query('COMMIT');

    console.log(`\n✅ Batch ${batchId} and all related records deleted.\n`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Rollback failed:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = parseArgs();
  validateArgs(args);

  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL not found in environment. Ensure .env.local exists.');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false }
  });

  try {
    // Quick connectivity check
    const connTest = await pool.query('SELECT NOW() as ts');
    console.log(`🔌 Connected to database at ${connTest.rows[0].ts}`);

    if (args.rollback) {
      await rollbackBatch(args.rollback, pool);
    } else if (args.mode === 'dry-run') {
      await dryRun(args.file, pool);
    } else if (args.mode === 'commit') {
      await commitImport(args.file, pool);
    }
  } catch (error) {
    console.error('💥 Fatal error:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();

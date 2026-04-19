const { Pool } = require('pg');
const { fetchPaidMetrics } = require('./lib/repositories/leaderboards.repo.ts'); // Wait, can't require TS directly.

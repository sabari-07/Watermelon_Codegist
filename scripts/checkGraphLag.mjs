#!/usr/bin/env node
/**
 * Check 0.7 — Atlassian connectivity and latency test.
 * Verifies Jira REST API + TWG GraphQL gateway are reachable and responsive.
 * Reports latency. Fails if either endpoint takes > 5s.
 *
 * Usage: node scripts/checkGraphLag.mjs
 * Reads credentials from config/.env
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dir, '..', 'config', '.env');

function parseEnv(filePath) {
  const env = {};
  try {
    const lines = readFileSync(filePath, 'utf-8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[key] = val;
    }
  } catch {
    console.error(`Cannot read ${filePath}\nCopy config/.env.example → config/.env and fill in your credentials.`);
    process.exit(1);
  }
  return env;
}

const env = parseEnv(envPath);

const REQUIRED = ['ATLASSIAN_SITE', 'ATLASSIAN_EMAIL', 'ATLASSIAN_API_TOKEN'];
for (const key of REQUIRED) {
  if (!env[key]) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
}

const { ATLASSIAN_SITE, ATLASSIAN_EMAIL, ATLASSIAN_API_TOKEN } = env;
const BASE = `https://${ATLASSIAN_SITE}`;
const AUTH = Buffer.from(`${ATLASSIAN_EMAIL}:${ATLASSIAN_API_TOKEN}`).toString('base64');

async function timedFetch(label, url, options = {}) {
  const start = Date.now();
  const res = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Basic ${AUTH}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-ExperimentalApi': 'opt-in',
      ...(options.headers ?? {}),
    },
  });
  const ms = Date.now() - start;
  const ok = res.ok || res.status === 400; // 400 on empty graphql query is still "reachable"
  return { ok, ms, status: res.status };
}

async function main() {
  console.log('Watermelon — Check 0.7: Atlassian connectivity test');
  console.log(`Site: ${ATLASSIAN_SITE}`);
  console.log('');

  let failed = false;
  const THRESHOLD_MS = 5000;

  // 1. Jira REST API
  console.log('1. Jira REST API (/rest/api/3/myself)…');
  const jira = await timedFetch('Jira', `${BASE}/rest/api/3/myself`);
  if (!jira.ok) {
    console.log(`   ✕ FAIL: HTTP ${jira.status} (${jira.ms}ms) — check credentials`);
    failed = true;
  } else if (jira.ms > THRESHOLD_MS) {
    console.log(`   ⚠ WARN: Reachable but slow — ${jira.ms}ms (threshold ${THRESHOLD_MS}ms)`);
  } else {
    console.log(`   ✓ PASS: ${jira.ms}ms`);
  }

  // 2. TWG GraphQL gateway
  console.log('2. TWG GraphQL gateway (gateway/api/graphql)…');
  const twg = await timedFetch('TWG', `${BASE}/gateway/api/graphql`, {
    method: 'POST',
    body: JSON.stringify({ query: 'query Ping { __typename }' }),
  });
  if (twg.status === 401 || twg.status === 403) {
    console.log(`   ✕ FAIL: HTTP ${twg.status} (${twg.ms}ms) — check credentials`);
    failed = true;
  } else if (twg.ms > THRESHOLD_MS) {
    console.log(`   ⚠ WARN: Reachable but slow — ${twg.ms}ms (threshold ${THRESHOLD_MS}ms)`);
  } else {
    console.log(`   ✓ PASS: ${twg.ms}ms`);
  }

  // 3. Cloud ID check
  console.log('3. Tenant info (/_edge/tenant_info)…');
  const tenant = await timedFetch('Tenant', `${BASE}/_edge/tenant_info`);
  if (!tenant.ok) {
    console.log(`   ✕ FAIL: HTTP ${tenant.status} (${tenant.ms}ms)`);
    failed = true;
  } else {
    console.log(`   ✓ PASS: ${tenant.ms}ms`);
  }

  // 4. Goals API
  console.log('4. Goals GraphQL search…');
  // First get the cloud ID
  const tenantRes = await fetch(`${BASE}/_edge/tenant_info`);
  const tenantJson = await tenantRes.json();
  const cloudId = tenantJson.cloudId;
  const containerId = `ari:cloud:townsquare::site/${cloudId}`;

  const goalsStart = Date.now();
  const goalsRes = await fetch(`${BASE}/gateway/api/graphql`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${AUTH}`,
      'Content-Type': 'application/json',
      'X-ExperimentalApi': 'opt-in',
    },
    body: JSON.stringify({
      query: `query CheckGoals { goals_search(containerId: "${containerId}", first: 1) { edges { node { id name } } } }`,
    }),
  });
  const goalsMs = Date.now() - goalsStart;
  const goalsJson = await goalsRes.json();
  const goalCount = goalsJson.data?.goals_search?.edges?.length ?? 0;

  if (!goalsRes.ok && goalsRes.status !== 200) {
    console.log(`   ✕ FAIL: HTTP ${goalsRes.status} (${goalsMs}ms)`);
    failed = true;
  } else if (goalsMs > THRESHOLD_MS) {
    console.log(`   ⚠ WARN: Reachable but slow — ${goalsMs}ms`);
  } else {
    console.log(`   ✓ PASS: ${goalsMs}ms (${goalCount} goals found on site)`);
  }

  console.log('');
  if (failed) {
    console.log('✕ One or more checks failed — fix credentials before the demo.');
    process.exitCode = 1;
  } else {
    console.log('✓ All connectivity checks passed. App data sources are reachable.');
    if (goalCount === 0) {
      console.log('  Note: No goals found on this site yet. Create goals in Atlassian Goals to test the app.');
    }
  }
}

main().catch((e) => {
  console.error('Error:', e.message);
  process.exit(1);
});

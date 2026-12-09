import { sql } from '@forge/sql';
import { migrationRunner } from '@forge/sql/out/migration';
import { GoalSnapshot, GoalLinkRow, MismatchType, StatusLevel, ConfidenceLevel, SignalResult } from '../evidence/types';

// ── Migrations ────────────────────────────────────────────────────────────────

export async function runMigrations(): Promise<void> {
  await migrationRunner
    .enqueue(
      'v1_create_goal_snapshot',
      `CREATE TABLE IF NOT EXISTS goal_snapshot (
        goal_ari       VARCHAR(255) PRIMARY KEY,
        claimed_state  VARCHAR(16)  NOT NULL,
        claimed_at     VARCHAR(32)  NOT NULL,
        evidence_state VARCHAR(16)  NOT NULL,
        gap            INTEGER      NOT NULL DEFAULT 0,
        confidence     VARCHAR(8)   NOT NULL DEFAULT 'LOW',
        signals_json   TEXT         NOT NULL,
        computed_at    VARCHAR(32)  NOT NULL,
        mismatch_type  VARCHAR(32)
      )`
    )
    .enqueue(
      'v1_create_goal_link',
      `CREATE TABLE IF NOT EXISTS goal_link (
        goal_ari   VARCHAR(255) NOT NULL,
        issue_key  VARCHAR(64)  NOT NULL,
        created_by VARCHAR(256) NOT NULL,
        created_at VARCHAR(32)  NOT NULL,
        PRIMARY KEY (goal_ari, issue_key)
      )`
    )
    .enqueue(
      'v1_create_review_note',
      `CREATE TABLE IF NOT EXISTS review_note (
        id         VARCHAR(36)  PRIMARY KEY,
        goal_ari   VARCHAR(255) NOT NULL,
        author     VARCHAR(256) NOT NULL,
        note       TEXT         NOT NULL,
        created_at VARCHAR(32)  NOT NULL
      )`
    )
    .enqueue(
      'v1_create_demo_state',
      `CREATE TABLE IF NOT EXISTS demo_state (
        id                  INTEGER     PRIMARY KEY,
        project_key         VARCHAR(32) NOT NULL,
        stage               VARCHAR(16) NOT NULL,
        created_issue_keys  TEXT        NOT NULL
      )`
    )
    .enqueue(
      'v1_create_watermelon_settings',
      `CREATE TABLE IF NOT EXISTS watermelon_settings (
        id        INTEGER PRIMARY KEY,
        data_json TEXT    NOT NULL
      )`
    )
    .enqueue(
      'v2_create_evidence_job',
      `CREATE TABLE IF NOT EXISTS evidence_job (
        goal_ari  VARCHAR(255) PRIMARY KEY,
        queued_at BIGINT       NOT NULL
      )`
    )
    .run()
    .catch((e: any) => {
      console.error('migration failed', JSON.stringify(e?.cause?.context?.debug ?? e?.cause ?? e));
      throw e;
    });
}

// ── Goal Snapshots ────────────────────────────────────────────────────────────

export async function upsertSnapshot(snap: GoalSnapshot): Promise<void> {
  await sql
    .prepare<unknown>(
      `INSERT INTO goal_snapshot
         (goal_ari, claimed_state, claimed_at, evidence_state, gap, confidence, signals_json, computed_at, mismatch_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         claimed_state  = VALUES(claimed_state),
         claimed_at     = VALUES(claimed_at),
         evidence_state = VALUES(evidence_state),
         gap            = VALUES(gap),
         confidence     = VALUES(confidence),
         signals_json   = VALUES(signals_json),
         computed_at    = VALUES(computed_at),
         mismatch_type  = VALUES(mismatch_type)`
    )
    .bindParams(
      snap.goalAri,
      snap.claimedState,
      snap.claimedAt,
      snap.evidenceState,
      snap.gap,
      snap.confidence,
      JSON.stringify(snap.signalsJson),
      snap.computedAt,
      snap.mismatchType ?? null
    )
    .execute();
}

export async function getSnapshot(goalAri: string): Promise<GoalSnapshot | null> {
  const result = await sql
    .prepare<{ goal_ari: string; claimed_state: string; claimed_at: string; evidence_state: string; gap: number; confidence: string; signals_json: string; computed_at: string; mismatch_type: string | null }>(
      'SELECT * FROM goal_snapshot WHERE goal_ari = ?'
    )
    .bindParams(goalAri)
    .execute();
  if (!result.rows.length) return null;
  return rowToSnapshot(result.rows[0]);
}

export async function getAllSnapshots(): Promise<GoalSnapshot[]> {
  const result = await sql.executeRaw<{ goal_ari: string; claimed_state: string; claimed_at: string; evidence_state: string; gap: number; confidence: string; signals_json: string; computed_at: string; mismatch_type: string | null }>(
    'SELECT * FROM goal_snapshot ORDER BY gap DESC, computed_at DESC'
  );
  return (result.rows as unknown[]).map((r) => rowToSnapshot(r));
}

export async function getWatermelonSnapshots(minGap = 1): Promise<GoalSnapshot[]> {
  const result = await sql
    .prepare<{ goal_ari: string; claimed_state: string; claimed_at: string; evidence_state: string; gap: number; confidence: string; signals_json: string; computed_at: string; mismatch_type: string | null }>(
      'SELECT * FROM goal_snapshot WHERE gap >= ? ORDER BY gap DESC'
    )
    .bindParams(minGap)
    .execute();
  return (result.rows as unknown[]).map((r) => rowToSnapshot(r));
}

// ── Goal Links (fallback when native Goals field is empty) ────────────────────

export async function addGoalLink(link: GoalLinkRow): Promise<void> {
  await sql
    .prepare<unknown>(
      `INSERT IGNORE INTO goal_link (goal_ari, issue_key, created_by, created_at) VALUES (?, ?, ?, ?)`
    )
    .bindParams(link.goalAri, link.issueKey, link.createdBy, link.createdAt)
    .execute();
}

export async function getGoalLinks(goalAri: string): Promise<GoalLinkRow[]> {
  const result = await sql
    .prepare<{ goal_ari: string; issue_key: string; created_by: string; created_at: string }>(
      'SELECT * FROM goal_link WHERE goal_ari = ?'
    )
    .bindParams(goalAri)
    .execute();
  return result.rows.map((r) => ({
    goalAri: r.goal_ari,
    issueKey: r.issue_key,
    createdBy: r.created_by,
    createdAt: r.created_at,
  }));
}

export async function deleteGoalLinks(goalAri: string): Promise<void> {
  await sql
    .prepare<unknown>('DELETE FROM goal_link WHERE goal_ari = ?')
    .bindParams(goalAri)
    .execute();
}

/** Removes links to the given issues from every goal (used by demo reset). */
export async function deleteGoalLinksForIssues(issueKeys: string[]): Promise<void> {
  if (issueKeys.length === 0) return;
  const placeholders = issueKeys.map(() => '?').join(', ');
  await sql
    .prepare<unknown>(`DELETE FROM goal_link WHERE issue_key IN (${placeholders})`)
    .bindParams(...issueKeys)
    .execute();
}

// ── Demo State ────────────────────────────────────────────────────────────────

export async function saveDemoState(projectKey: string, stage: string, issueKeys: string[]): Promise<void> {
  await sql
    .prepare<unknown>(
      `INSERT INTO demo_state (id, project_key, stage, created_issue_keys) VALUES (1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         project_key = VALUES(project_key),
         stage = VALUES(stage),
         created_issue_keys = VALUES(created_issue_keys)`
    )
    .bindParams(projectKey, stage, JSON.stringify(issueKeys))
    .execute();
}

export async function getDemoState(): Promise<{ projectKey: string; stage: string; createdIssueKeys: string[] } | null> {
  const result = await sql.executeRaw<{ project_key: string; stage: string; created_issue_keys: string }>(
    'SELECT * FROM demo_state WHERE id = 1'
  );
  if (!result.rows.length) return null;
  const r = result.rows[0];
  return {
    projectKey: r.project_key,
    stage: r.stage,
    createdIssueKeys: JSON.parse(r.created_issue_keys ?? '[]'),
  };
}

export async function clearDemoState(): Promise<void> {
  await sql.executeRaw<unknown>('DELETE FROM demo_state');
}

// ── Settings (SQL-backed) ─────────────────────────────────────────────────────

/**
 * Claims the right to queue an evidence job for a goal. Returns false when a
 * job was queued less than `minIntervalMs` ago, so portfolio polls and button
 * clicks don't pile up duplicate jobs (which hit the Teamwork Graph rate limit
 * on 8 Dec). Pass `force` for user actions that must recompute right away.
 */
export async function claimEvidenceJob(goalAri: string, minIntervalMs: number, force = false): Promise<boolean> {
  const now = Date.now();
  if (!force) {
    const result = await sql
      .prepare<{ queued_at: number }>('SELECT queued_at FROM evidence_job WHERE goal_ari = ?')
      .bindParams(goalAri)
      .execute();
    const last = Number(result.rows[0]?.queued_at ?? 0);
    if (now - last < minIntervalMs) return false;
  }
  await sql
    .prepare<unknown>('INSERT INTO evidence_job (goal_ari, queued_at) VALUES (?, ?) ON DUPLICATE KEY UPDATE queued_at = VALUES(queued_at)')
    .bindParams(goalAri, now)
    .execute();
  return true;
}

export async function getSettingsRow(): Promise<string | null> {
  try {
    const result = await sql.executeRaw<{ data_json: string }>(
      'SELECT data_json FROM watermelon_settings WHERE id = 1'
    );
    return result.rows[0]?.data_json ?? null;
  } catch {
    return null;
  }
}

export async function saveSettingsRow(dataJson: string): Promise<void> {
  await sql
    .prepare<unknown>(
      `INSERT INTO watermelon_settings (id, data_json) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE data_json = VALUES(data_json)`
    )
    .bindParams(dataJson)
    .execute();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function rowToSnapshot(r: any): GoalSnapshot {
  return {
    goalAri: r.goal_ari,
    claimedState: r.claimed_state as StatusLevel,
    claimedAt: r.claimed_at,
    evidenceState: r.evidence_state as StatusLevel,
    gap: Number(r.gap),
    confidence: r.confidence as ConfidenceLevel,
    signalsJson: JSON.parse(r.signals_json ?? '[]') as SignalResult[],
    computedAt: r.computed_at,
    mismatchType: (r.mismatch_type ?? null) as MismatchType,
  };
}

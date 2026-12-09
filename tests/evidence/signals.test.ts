import { describe, it, expect } from 'vitest';
import { evaluateS1 } from '../../src/backend/evidence/signals/s1Progress';
import { evaluateS2 } from '../../src/backend/evidence/signals/s2Stalled';
import { evaluateS3 } from '../../src/backend/evidence/signals/s3ScopeGrowth';
import { evaluateS4 } from '../../src/backend/evidence/signals/s4Blockers';
import { evaluateS5 } from '../../src/backend/evidence/signals/s5Reopened';
import { evaluateS6 } from '../../src/backend/evidence/signals/s6SlippedDates';
import { DEFAULT_SETTINGS } from '../../src/backend/evidence/config';
import type { IssueWithChangelog, IssueLink } from '../../src/backend/evidence/types';

const NOW = '2024-06-15T10:00:00.000Z';
const UPDATE_DATE = '2024-06-12T10:00:00.000Z'; // 3 days ago
const GOAL_START = '2024-05-01';
const GOAL_TARGET = '2024-08-01';

function mkIssue(key: string, overrides: Partial<IssueWithChangelog['issue']> = {}): IssueWithChangelog {
  return {
    issue: {
      key,
      id: key,
      summary: `Issue ${key}`,
      status: { name: 'In Progress', category: 'IN_PROGRESS' },
      issuetype: 'Story',
      priority: 'Medium',
      storyPoints: 1,
      created: '2024-05-01T00:00:00.000Z',
      updated: '2024-06-14T10:00:00.000Z',
      flagged: false,
      ...overrides,
    },
    changelog: [],
  };
}

// ─── S1: Progress gap ─────────────────────────────────────────────────────────

describe('S1 progress gap', () => {
  it('does not fire when most issues are done', () => {
    const issues = [
      mkIssue('P-1', { status: { name: 'Done', category: 'DONE' } }),
      mkIssue('P-2', { status: { name: 'Done', category: 'DONE' } }),
      mkIssue('P-3', { status: { name: 'Done', category: 'DONE' } }),
      mkIssue('P-4', { status: { name: 'In Progress', category: 'IN_PROGRESS' } }),
    ];
    const result = evaluateS1({
      issues,
      goalStartDate: GOAL_START,
      goalTargetDate: GOAL_TARGET,
      asOf: NOW,
      progressGapThreshold: DEFAULT_SETTINGS.progressGapThreshold,
      updateCreatedAt: UPDATE_DATE,
    });
    expect(result.score).toBe(0);
  });

  it('fires when all issues are To Do and target date is past', () => {
    const issues = Array.from({ length: 8 }, (_, i) =>
      mkIssue(`P-${i}`, { status: { name: 'To Do', category: 'TODO' } })
    );
    // Target already passed → 100% time elapsed, 0% done → big gap
    const result = evaluateS1({
      issues,
      goalStartDate: '2024-04-01',
      goalTargetDate: '2024-05-01', // in the past
      asOf: NOW,
      progressGapThreshold: DEFAULT_SETTINGS.progressGapThreshold,
      updateCreatedAt: UPDATE_DATE,
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });

  it('returns id S1', () => {
    const result = evaluateS1({
      issues: [],
      goalStartDate: GOAL_START,
      goalTargetDate: GOAL_TARGET,
      asOf: NOW,
      progressGapThreshold: 0.25,
      updateCreatedAt: UPDATE_DATE,
    });
    expect(result.id).toBe('S1');
  });
});

// ─── S2: Stalled work ─────────────────────────────────────────────────────────

describe('S2 stalled work', () => {
  it('does not fire within grace period after update', () => {
    // updateCreatedAt = 3 days ago; stalledWorkingDays = 10 — no issue
    const issues = [mkIssue('P-1')];
    const result = evaluateS2({
      issues,
      asOf: NOW,
      updateCreatedAt: UPDATE_DATE,
      stalledWorkingDays: DEFAULT_SETTINGS.stalledWorkingDays,
      stalledCalendarDays: DEFAULT_SETTINGS.stalledCalendarDays,
    });
    expect(result.score).toBe(0);
  });

  it('fires when in-progress issue has had no changes for > stalledWorkingDays', () => {
    // Update was 25 working days ago; issue last changed 25 days ago
    const longAgoUpdate = '2024-05-05T10:00:00.000Z';
    const longAgoChanged = '2024-05-05T08:00:00.000Z';
    const stalledIssue: IssueWithChangelog = {
      issue: {
        ...mkIssue('P-1').issue,
        status: { name: 'In Progress', category: 'IN_PROGRESS' },
        updated: longAgoChanged,
      },
      changelog: [
        {
          created: longAgoChanged,
          author: 'user1',
          items: [{ field: 'status', fieldtype: 'jira', from: null, fromString: 'To Do', to: null, toString: 'In Progress' }],
        },
      ],
    };
    const result = evaluateS2({
      issues: [stalledIssue],
      asOf: NOW,
      updateCreatedAt: longAgoUpdate,
      stalledWorkingDays: 3, // low threshold to ensure trigger
      stalledCalendarDays: 5,
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });
});

// ─── S3: Scope growth ─────────────────────────────────────────────────────────

describe('S3 scope growth', () => {
  it('does not fire when no new issues added after update', () => {
    const issues = [
      mkIssue('P-1', { created: '2024-05-01T00:00:00.000Z' }),
      mkIssue('P-2', { created: '2024-05-10T00:00:00.000Z' }),
    ];
    const result = evaluateS3({
      issues,
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
      scopeGrowthThreshold: DEFAULT_SETTINGS.scopeGrowthThreshold,
    });
    expect(result.score).toBe(0);
  });

  it('fires when > threshold new issues added after update', () => {
    const before = Array.from({ length: 5 }, (_, i) =>
      mkIssue(`P-old-${i}`, { created: '2024-05-01T00:00:00.000Z' })
    );
    const after = Array.from({ length: 5 }, (_, i) =>
      mkIssue(`P-new-${i}`, { created: NOW }) // added AFTER update
    );
    const result = evaluateS3({
      issues: [...before, ...after],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
      scopeGrowthThreshold: 0.15, // 50% growth > 15% threshold
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });
});

// ─── S4: Blocked critical path ────────────────────────────────────────────────

describe('S4 blocked critical path', () => {
  it('does not fire with no blocked issues', () => {
    const result = evaluateS4({
      issues: [mkIssue('P-1')],
      links: new Map(),
      asOf: NOW,
    });
    expect(result.score).toBe(0);
  });

  it('fires when a critical issue is flagged', () => {
    const result = evaluateS4({
      issues: [mkIssue('P-1', { flagged: true })],
      links: new Map(),
      asOf: NOW,
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });

  it('fires when a story inside a linked epic is blocked', () => {
    const links = new Map<string, IssueLink[]>([
      ['S-2', [{ type: 'is blocked by', direction: 'inward', linkedIssueKey: 'PLAT-1' }]],
    ]);
    const result = evaluateS4({
      issues: [mkIssue('E-1', { issuetype: 'Epic' }), mkIssue('S-2', { epicKey: 'E-1' })],
      links,
      asOf: NOW,
    });
    expect(result.triggered).toBe(true);
    expect(result.sourceLinks).toEqual(['jira:issue:S-2']);
  });

  it('uses flag history, so a flag added after asOf does not count at asOf', () => {
    const flaggedLater: IssueWithChangelog = {
      issue: { ...mkIssue('P-1').issue, flagged: true },
      changelog: [{
        created: '2024-06-14T10:00:00.000Z',
        author: 'user1',
        items: [{ field: 'Flagged', fieldtype: 'custom', from: null, fromString: null, to: '[10019]', toString: 'Impediment' }],
      }],
    };
    expect(evaluateS4({ issues: [flaggedLater], links: new Map(), asOf: UPDATE_DATE }).triggered).toBe(false);
    expect(evaluateS4({ issues: [flaggedLater], links: new Map(), asOf: NOW }).triggered).toBe(true);
  });

  it('fires when issue has "is blocked by" inward link', () => {
    const links = new Map<string, IssueLink[]>([
      ['P-1', [{ type: 'is blocked by', direction: 'inward', linkedIssueKey: 'OTHER-99' }]],
    ]);
    const result = evaluateS4({
      issues: [mkIssue('P-1')],
      links,
      asOf: NOW,
    });
    expect(result.score).toBeGreaterThan(0);
  });
});

// ─── S5: Quality regression ───────────────────────────────────────────────────

describe('S5 quality regression', () => {
  it('does not fire with no reopened bugs', () => {
    const result = evaluateS5({
      issues: [mkIssue('P-1')],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
    });
    expect(result.score).toBe(0);
  });

  it('fires when a Bug is reopened after update', () => {
    // Bug was Done at update time (no transition before update)
    // Then transitioned from Done to In Progress after update
    const reopenedBug: IssueWithChangelog = {
      issue: {
        ...mkIssue('BUG-1').issue,
        issuetype: 'Bug',
        status: { name: 'In Progress', category: 'IN_PROGRESS' },
      },
      changelog: [
        {
          created: '2024-06-14T10:00:00.000Z', // after UPDATE_DATE
          author: 'user1',
          items: [{
            field: 'status',
            fieldtype: 'jira',
            from: null,
            fromString: 'Done',
            to: null,
            toString: 'In Progress',
          }],
        },
      ],
    };
    const result = evaluateS5({
      issues: [reopenedBug],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });

  const reopenedAs = (key: string, issuetype: string, at = '2024-06-14T10:00:00.000Z'): IssueWithChangelog => ({
    issue: { ...mkIssue(key).issue, issuetype },
    changelog: [
      {
        created: at,
        author: 'user1',
        items: [{ field: 'status', fieldtype: 'jira', from: null, fromString: 'Done', to: null, toString: 'In Progress' }],
      },
    ],
  });

  it('fires for a reopened Story (team-managed projects often have no Bug type)', () => {
    const result = evaluateS5({ issues: [reopenedAs('P-1', 'Story')], updateCreatedAt: UPDATE_DATE, asOf: NOW });
    expect(result.triggered).toBe(true);
    expect(result.reason).toContain('1 item reopened');
  });

  it('does not fire for an Epic moved out of Done', () => {
    const result = evaluateS5({ issues: [reopenedAs('E-1', 'Epic')], updateCreatedAt: UPDATE_DATE, asOf: NOW });
    expect(result.score).toBe(0);
  });

  it('does not fire for a reopen that happened before the update', () => {
    const result = evaluateS5({
      issues: [reopenedAs('P-1', 'Story', '2024-06-11T10:00:00.000Z')],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
    });
    expect(result.score).toBe(0);
  });
});

// ─── S6: Slipped dates ────────────────────────────────────────────────────────

describe('S6 slipped dates', () => {
  it('does not fire when no epics with due dates', () => {
    const result = evaluateS6({
      issues: [mkIssue('P-1', { issuetype: 'Story', dueDate: undefined })],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
      minSlipWorkingDays: 5,
    });
    expect(result.score).toBe(0);
  });

  it('fires when an epic due date was pushed out more than minSlipWorkingDays', () => {
    // Due date moved from 2024-06-01 to 2024-06-25 (much more than 5 working days)
    const issue: IssueWithChangelog = {
      issue: { ...mkIssue('P-1').issue, issuetype: 'Epic', dueDate: '2024-06-25' },
      changelog: [
        {
          created: '2024-06-13T10:00:00.000Z',
          author: 'user1',
          items: [{ field: 'duedate', fieldtype: 'jira', from: null, fromString: '2024-06-01', to: null, toString: '2024-06-25' }],
        },
      ],
    };
    const result = evaluateS6({
      issues: [issue],
      updateCreatedAt: UPDATE_DATE,
      asOf: NOW,
      minSlipWorkingDays: 5,
    });
    expect(result.score).toBeGreaterThan(0);
    expect(result.triggered).toBe(true);
  });
});

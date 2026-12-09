import { describe, it, expect } from 'vitest';
import { evaluate, scoreToStatus, computeGap } from '../../src/backend/evidence/engine';
import { DEFAULT_SETTINGS } from '../../src/backend/evidence/config';
import type { GoalNode, IssueWithChangelog, IssueLink } from '../../src/backend/evidence/types';

const NOW_ISO = '2024-06-15T10:00:00.000Z';
const NOW = new Date(NOW_ISO);

function mkGoal(overrides: Partial<GoalNode> = {}): GoalNode {
  return {
    ari: 'ari:cloud:goals::goal/test-123',
    name: 'Test goal',
    state: 'ON_TRACK',
    createdAt: '2024-05-01T00:00:00.000Z',
    startDate: '2024-05-01',
    targetDate: '2024-07-01',
    ...overrides,
  };
}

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

const BASE_INPUT = {
  goal: mkGoal(),
  issues: [] as IssueWithChangelog[],
  links: new Map<string, IssueLink[]>(),
  updateCreatedAt: '2024-06-12T10:00:00.000Z',
  asOf: NOW_ISO,
};

describe('evaluate()', () => {
  it('returns ON_TRACK with score 0 for empty issue list', () => {
    const result = evaluate(BASE_INPUT);
    expect(result.status).toBe('ON_TRACK');
    expect(result.score).toBe(0);
  });

  it('returns LOW confidence for < 5 items', () => {
    const result = evaluate({ ...BASE_INPUT, issues: [mkIssue('P-1')] });
    expect(result.confidence).toBe('LOW');
  });

  it('returns MEDIUM confidence for 5–9 items', () => {
    const issues = Array.from({ length: 7 }, (_, i) => mkIssue(`P-${i}`));
    const result = evaluate({ ...BASE_INPUT, issues });
    expect(result.confidence).toBe('MEDIUM');
  });

  it('returns HIGH confidence for >= 10 items', () => {
    const issues = Array.from({ length: 12 }, (_, i) => mkIssue(`P-${i}`));
    const result = evaluate({ ...BASE_INPUT, issues });
    expect(result.confidence).toBe('HIGH');
  });

  it('S5 fires when a bug is reopened after update', () => {
    const updateDate = '2024-06-12T10:00:00.000Z';
    const bugReopened: IssueWithChangelog = {
      issue: { ...mkIssue('BUG-1').issue, issuetype: 'Bug', status: { name: 'In Progress', category: 'IN_PROGRESS' } },
      changelog: [
        {
          created: '2024-06-14T10:00:00.000Z', // after update
          author: 'user1',
          items: [{ field: 'status', fieldtype: 'jira', from: null, fromString: 'Done', to: null, toString: 'In Progress' }],
        },
      ],
    };
    const result = evaluate({ ...BASE_INPUT, issues: [bugReopened], updateCreatedAt: updateDate });
    const s5 = result.signals.find((s) => s.id === 'S5');
    expect(s5?.score).toBeGreaterThan(0);
  });

  it('reports all 6 signal IDs', () => {
    const result = evaluate(BASE_INPUT);
    const ids = result.signals.map((s) => s.id).sort();
    expect(ids).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6']);
  });

  it('provides asOf in result matching input', () => {
    const result = evaluate(BASE_INPUT);
    expect(result.asOf).toBe(NOW_ISO);
  });

  it('asOf lets past state differ from current state', () => {
    // A bug reopened at NOW should fire S5 when asOf=NOW but not when asOf=yesterday
    const yesterday = new Date(NOW);
    yesterday.setDate(yesterday.getDate() - 1);

    const bugReopened: IssueWithChangelog = {
      issue: { ...mkIssue('BUG-2').issue, issuetype: 'Bug' },
      changelog: [
        {
          created: NOW_ISO, // reopened right at NOW
          author: 'user1',
          items: [{ field: 'status', fieldtype: 'jira', from: null, fromString: 'Done', to: null, toString: 'In Progress' }],
        },
      ],
    };

    const updateDate = '2024-06-10T10:00:00.000Z'; // 5 days before NOW
    const resultNow = evaluate({ ...BASE_INPUT, issues: [bugReopened], updateCreatedAt: updateDate, asOf: NOW_ISO });
    const resultYesterday = evaluate({ ...BASE_INPUT, issues: [bugReopened], updateCreatedAt: updateDate, asOf: yesterday.toISOString() });

    const s5now = resultNow.signals.find((s) => s.id === 'S5');
    const s5yesterday = resultYesterday.signals.find((s) => s.id === 'S5');
    expect((s5now?.score ?? 0)).toBeGreaterThan(s5yesterday?.score ?? 0);
  });
});

describe('scoreToStatus()', () => {
  it('maps score 0 to ON_TRACK', () => {
    expect(scoreToStatus(0, DEFAULT_SETTINGS)).toBe('ON_TRACK');
  });

  it('maps score 3 to ON_TRACK', () => {
    expect(scoreToStatus(3, DEFAULT_SETTINGS)).toBe('ON_TRACK');
  });

  it('maps score 4 to AT_RISK', () => {
    expect(scoreToStatus(4, DEFAULT_SETTINGS)).toBe('AT_RISK');
  });

  it('maps score 6 to AT_RISK', () => {
    expect(scoreToStatus(6, DEFAULT_SETTINGS)).toBe('AT_RISK');
  });

  it('maps score 7 to OFF_TRACK', () => {
    expect(scoreToStatus(7, DEFAULT_SETTINGS)).toBe('OFF_TRACK');
  });
});

describe('computeGap()', () => {
  it('gap 0 when both ON_TRACK', () => {
    expect(computeGap('ON_TRACK', 'ON_TRACK')).toBe(0);
  });

  it('gap +1 for ON_TRACK claim, AT_RISK evidence (watermelon)', () => {
    expect(computeGap('ON_TRACK', 'AT_RISK')).toBe(1);
  });

  it('gap +2 for ON_TRACK claim, OFF_TRACK evidence (severe)', () => {
    expect(computeGap('ON_TRACK', 'OFF_TRACK')).toBe(2);
  });

  it('gap -1 for AT_RISK claim, ON_TRACK evidence (pessimistic)', () => {
    expect(computeGap('AT_RISK', 'ON_TRACK')).toBe(-1);
  });
});

import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import DynamicTable from '@atlaskit/dynamic-table';
import Textfield from '@atlaskit/textfield';
import SearchIcon from '@atlaskit/icon/core/search';
import RefreshIcon from '@atlaskit/icon/core/refresh';
import StatusErrorIcon from '@atlaskit/icon/core/status-error';
import LinkIcon from '@atlaskit/icon/core/link';
import ClockIcon from '@atlaskit/icon/core/clock';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import GoalIcon from '@atlaskit/icon/core/goal';
import PlayIcon from '@atlaskit/icon/core/timeline';
import { Page } from '../index';
import WatermelonPill from '../components/WatermelonPill';
import { Button, IconButton, Card, Heading, Subtle, SectionMessage, Lozenge, StatusLozenge, Spinner, Skeleton, EmptyState, IconTile, Tooltip } from '../ui/kit';
import { t, Tone } from '../ui/tokens';

type Verdict = 'WATERMELON' | 'BACKED' | 'PESSIMISTIC' | 'UNBACKED' | 'NO_UPDATES' | 'COMPUTING';

interface PortfolioRow {
  ari: string;
  key: string | null;
  name: string;
  type: 'goal' | 'project';
  verdict: Verdict | null;
  claimedState: string;
  evidenceState: string | null;
  gap: number | null;
  mismatchType: string | null;
  confidence: string | null;
  computedAt: string | null;
  latestUpdateAt: string | null;
  staleDays: number | null;
  computing: boolean;
}

type Filter = 'all' | 'WATERMELON' | 'UNBACKED' | 'STALE' | 'BACKED';

// Most urgent first (also the sort key for the Verdict column).
const ORDER: Record<string, number> = { WATERMELON: 0, UNBACKED: 1, COMPUTING: 2, PESSIMISTIC: 3, BACKED: 4, NO_UPDATES: 5 };
const LEVEL: Record<string, number> = { ON_TRACK: 0, AT_RISK: 1, OFF_TRACK: 2 };

interface Props {
  navigate: (page: Page) => void;
}

export default function PortfolioPage({ navigate }: Props) {
  const [rows, setRows] = useState<PortfolioRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const load = () => {
    setRefreshing(true);
    invoke<{ rows: PortfolioRow[] }>('getPortfolio')
      .then((data) => {
        setRows((data as { rows: PortfolioRow[] }).rows);
        setError(null);
      })
      .catch((err) => setError(err?.message ?? 'Failed to load the portfolio.'))
      .finally(() => { setLoaded(true); setRefreshing(false); });
  };

  // Each load reads every goal from Teamwork Graph, so poll quickly only while
  // something is computing; otherwise every 2 minutes. Polling every 20 s with
  // 17 goals hit the Teamwork Graph rate limit on 8 Dec.
  const anyComputing = rows.some((r) => r.computing);
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const interval = setInterval(load, anyComputing ? 20000 : 120000);
    return () => clearInterval(interval);
  }, [anyComputing]);

  if (!loaded) return <LoadingState />;

  if (error && rows.length === 0) {
    return (
      <SectionMessage tone="danger" title="Couldn't load your goals" actions={<Button onClick={load}>Try again</Button>}>
        {error}
      </SectionMessage>
    );
  }

  const goals = rows.filter((r) => r.type === 'goal');
  if (goals.length === 0) {
    return (
      <EmptyState
        title="No goals to audit yet"
        actions={<Button appearance="primary" iconBefore={PlayIcon} onClick={() => navigate({ name: 'setup' })}>Run the 5-minute demo</Button>}
      >
        Watermelon checks the status updates on Atlassian Goals you own or follow against the Jira work behind them.
        Create a goal in Goals and post an update, or run the demo to see a watermelon caught.
      </EmptyState>
    );
  }

  const count = (v: Verdict) => goals.filter((r) => r.verdict === v).length;
  const watermelons = count('WATERMELON');
  const severe = goals.filter((r) => r.verdict === 'WATERMELON' && (r.gap ?? 0) >= 2).length;
  const unbacked = count('UNBACKED');
  const backed = count('BACKED') + count('PESSIMISTIC');
  const stale = goals.filter((r) => r.staleDays !== null).length;
  const claimed = goals.filter((r) => r.verdict !== 'NO_UPDATES').length;
  const checked = watermelons + backed;
  const trustScore = checked ? Math.round((backed / checked) * 100) : null;

  const matches = (r: PortfolioRow) =>
    (filter === 'all' ? true
      : filter === 'STALE' ? r.staleDays !== null
        : filter === 'BACKED' ? r.verdict === 'BACKED' || r.verdict === 'PESSIMISTIC'
          : r.verdict === filter)
    && (!query || `${r.name} ${r.key ?? ''}`.toLowerCase().includes(query.toLowerCase()));

  const displayed = goals.filter(matches);
  const toggle = (f: Filter) => setFilter(filter === f ? 'all' : f);
  const open = (row: PortfolioRow) => navigate({ name: 'goal', goalAri: row.ari, goalName: row.name });

  const head = {
    cells: [
      { key: 'goal', content: 'Goal', isSortable: true, width: 36 },
      { key: 'claimed', content: 'Claimed', isSortable: true, width: 16 },
      { key: 'evidence', content: 'Evidence', isSortable: true, width: 14 },
      { key: 'verdict', content: 'Verdict', isSortable: true, width: 22 },
      { key: 'confidence', content: 'Confidence', isSortable: true, width: 12 },
    ],
  };

  const tableRows = displayed.map((row) => ({
    key: row.ari,
    onClick: () => open(row),
    isHighlighted: row.verdict === 'WATERMELON',
    cells: [
      {
        key: row.name.toLowerCase(),
        content: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '4px 0' }}>
            <IconTile icon={GoalIcon} tone={row.verdict === 'WATERMELON' ? 'danger' : row.verdict === 'UNBACKED' ? 'warning' : 'discovery'} size={28} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: t.text }}>{row.name}</div>
              {row.key && <Subtle>{row.key}</Subtle>}
            </div>
          </div>
        ),
      },
      {
        key: row.verdict === 'NO_UPDATES' ? 9 : LEVEL[row.claimedState] ?? 9,
        content: (
          <div>
            {row.verdict === 'NO_UPDATES' ? <Subtle>Not claimed yet</Subtle> : <StatusLozenge status={row.claimedState} />}
            {row.latestUpdateAt && (
              <div style={{ fontSize: 11, marginTop: 3, color: row.staleDays !== null ? t.warning.text : t.textSubtlest, fontWeight: row.staleDays !== null ? 600 : 400, display: 'flex', alignItems: 'center', gap: 3 }}>
                {row.staleDays !== null && <ClockIcon label="" color="currentColor" size="small" />}
                {row.staleDays !== null ? `Stale · ${row.staleDays} days` : formatRelative(row.latestUpdateAt)}
              </div>
            )}
          </div>
        ),
      },
      {
        key: row.evidenceState && !['UNBACKED', 'NO_UPDATES', 'COMPUTING'].includes(row.verdict ?? '') ? LEVEL[row.evidenceState] : 9,
        content: row.verdict === 'COMPUTING' ? <Spinner label="Checking" />
          : row.evidenceState && !['UNBACKED', 'NO_UPDATES'].includes(row.verdict ?? '')
            ? <StatusLozenge status={row.evidenceState} bold={row.verdict === 'WATERMELON'} />
            : <Subtle>–</Subtle>,
      },
      { key: (ORDER[row.verdict ?? ''] ?? 9) * 10 - (row.gap ?? 0), content: <VerdictCell row={row} /> },
      {
        key: { HIGH: 0, MEDIUM: 1, LOW: 2 }[row.confidence ?? ''] ?? 9,
        content: row.confidence && !['UNBACKED', 'NO_UPDATES', 'COMPUTING'].includes(row.verdict ?? '')
          ? <ConfidenceBars level={row.confidence} />
          : null,
      },
    ],
  }));

  return (
    <div className="wm-rise">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 280 }}>
          <Heading level={1}>Goal status audit</Heading>
          <p style={{ margin: '6px 0 0', color: t.textSubtle, maxWidth: 680 }}>
            Every goal update is a claim. Watermelon checks each claim against the Jira work linked to the goal, using the
            change history, and shows where the status is ahead of the work.
          </p>
        </div>
        {trustScore !== null && (
          <Tooltip content="Share of checked claims that the Jira work backs">
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1, color: trustScore >= 80 ? t.success.text : trustScore >= 50 ? t.warning.text : t.danger.text }}>{trustScore}%</div>
              <Subtle>of checked claims backed</Subtle>
            </div>
          </Tooltip>
        )}
      </div>

      <Headline watermelons={watermelons} severe={severe} unbacked={unbacked} claimed={claimed} onDemo={() => navigate({ name: 'setup' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
        <Metric icon={StatusErrorIcon} tone="danger" value={watermelons} label="Watermelons" hint="The work is worse than the claim" active={filter === 'WATERMELON'} onClick={() => toggle('WATERMELON')} />
        <Metric icon={LinkIcon} tone="warning" value={unbacked} label="Unbacked claims" hint="A status, but no linked Jira work" active={filter === 'UNBACKED'} onClick={() => toggle('UNBACKED')} />
        <Metric icon={ClockIcon} tone="neutralTone" value={stale} label="Stale claims" hint="Latest update over 35 days old" active={filter === 'STALE'} onClick={() => toggle('STALE')} />
        <Metric icon={CheckCircleIcon} tone="success" value={backed} label="Backed by the work" hint="The evidence supports the claim" active={filter === 'BACKED'} onClick={() => toggle('BACKED')} />
      </div>

      {error && <div style={{ color: t.danger.text, fontSize: 13, marginBottom: 8 }}>Last refresh failed: {error}</div>}

      <Card padding={0}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: `1px solid ${t.border}`, flexWrap: 'wrap' }}>
          <Heading level={3}>{FILTER_LABEL[filter]}</Heading>
          <Lozenge>{`${displayed.length} of ${goals.length}`}</Lozenge>
          {filter !== 'all' && <Button size="sm" appearance="subtle" onClick={() => setFilter('all')}>Clear filter</Button>}
          <div style={{ flex: 1 }} />
          <div style={{ width: 260 }}>
            <Textfield
              isCompact
              placeholder="Search goals"
              aria-label="Search goals"
              value={query}
              onChange={(e) => setQuery((e.target as HTMLInputElement).value)}
              elemBeforeInput={<span style={{ paddingLeft: 8, display: 'flex', color: t.textSubtlest }}><SearchIcon label="" color="currentColor" /></span>}
            />
          </div>
          <IconButton icon={RefreshIcon} label={refreshing ? 'Refreshing…' : 'Refresh'} onClick={load} />
        </div>
        <div style={{ padding: '0 16px 4px' }} className="wm-table">
          <DynamicTable
            head={head}
            rows={tableRows}
            rowsPerPage={10}
            defaultSortKey="verdict"
            defaultSortOrder="ASC"
            isFixedSize
            emptyView={<div style={{ padding: 24, color: t.textSubtlest }}>No goals match.</div>}
          />
        </div>
      </Card>
    </div>
  );
}

const FILTER_LABEL: Record<Filter, string> = {
  all: 'All goals',
  WATERMELON: 'Watermelons',
  UNBACKED: 'Unbacked claims',
  STALE: 'Stale claims',
  BACKED: 'Backed by the work',
};

/** One sentence that says what matters most right now. */
function Headline({ watermelons, severe, unbacked, claimed, onDemo }: {
  watermelons: number; severe: number; unbacked: number; claimed: number; onDemo: () => void;
}) {
  if (watermelons > 0) {
    return (
      <SectionMessage tone="danger" title={`${watermelons} goal${watermelons === 1 ? ' claims' : 's claim'} a better status than the work supports${severe ? ` (${severe} severe)` : ''}`}>
        Open a goal to see which signals fired and the Jira issues behind them.
      </SectionMessage>
    );
  }
  if (claimed > 0 && unbacked === claimed) {
    return (
      <SectionMessage
        tone="warning"
        title={`None of your ${claimed} status claims is backed by linked Jira work`}
        actions={<Button appearance="primary" iconBefore={PlayIcon} onClick={onDemo}>Run the 5-minute demo</Button>}
      >
        Link a goal's epics in Jira's <strong>Goals</strong> field (picked up within about 2 minutes), or run the demo to see a watermelon caught.
      </SectionMessage>
    );
  }
  return null;
}

function Metric({ icon, tone, value, label, hint, active, onClick }: {
  icon: React.ComponentType<any>; tone: Tone; value: number; label: string; hint: string; active: boolean; onClick: () => void;
}) {
  const c = t[tone];
  return (
    <button
      className="wm-card-btn"
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: 'flex', gap: 12, alignItems: 'flex-start', textAlign: 'left', font: 'inherit', color: t.text,
        border: `2px solid ${active ? c.border : 'transparent'}`,
        borderRadius: t.radiusLarge,
        background: active ? c.bg : t.surfaceRaised,
        boxShadow: t.shadowRaised,
        padding: '14px 16px',
        cursor: 'pointer',
      }}
    >
      <IconTile icon={icon} tone={tone} size={36} />
      <div>
        <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1, color: value > 0 ? c.text : t.textSubtlest }}>{value}</div>
        <div style={{ fontWeight: 600, marginTop: 2 }}>{label}</div>
        <div style={{ fontSize: 12, color: t.textSubtlest }}>{hint}</div>
      </div>
    </button>
  );
}

function VerdictCell({ row }: { row: PortfolioRow }) {
  switch (row.verdict) {
    case 'WATERMELON':
    case 'BACKED':
    case 'PESSIMISTIC':
      return <WatermelonPill claimed={row.claimedState} evidence={row.evidenceState ?? row.claimedState} gap={row.gap ?? 0} />;
    case 'UNBACKED':
      return <Lozenge tone="warning" title="A status is claimed, but no Jira work is linked to back it">Unbacked claim</Lozenge>;
    case 'NO_UPDATES':
      return <Lozenge title="Post a status update in Atlassian Goals to check it">No updates</Lozenge>;
    case 'COMPUTING':
      return <Subtle>Checking…</Subtle>;
    default:
      return null;
  }
}

/** Confidence as three bars, like a signal meter. */
function ConfidenceBars({ level }: { level: string }) {
  const n = { HIGH: 3, MEDIUM: 2, LOW: 1 }[level] ?? 0;
  const label = level.charAt(0) + level.slice(1).toLowerCase();
  return (
    <Tooltip content={`${label} confidence: ${level === 'HIGH' ? '10+' : level === 'MEDIUM' ? '5–9' : 'under 5'} linked work items`}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 2, height: 14 }} aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} style={{ width: 4, height: 4 + i * 3, borderRadius: 1, background: i <= n ? t.textSubtle : t.border }} />
          ))}
        </span>
        <Subtle>{label}</Subtle>
      </span>
    </Tooltip>
  );
}

function LoadingState() {
  return (
    <div>
      <Skeleton width={260} height={28} style={{ marginBottom: 10 }} />
      <Skeleton width="50%" height={16} style={{ marginBottom: 24 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={92} />)}
      </div>
      {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={48} style={{ marginBottom: 8 }} />)}
    </div>
  );
}

function formatRelative(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`;
}

import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@forge/bridge';
import Breadcrumbs, { BreadcrumbsItem } from '@atlaskit/breadcrumbs';
import Textfield from '@atlaskit/textfield';
import LinkExternalIcon from '@atlaskit/icon/core/link-external';
import AiChatIcon from '@atlaskit/icon/core/ai-chat';
import PulseIcon from '@atlaskit/icon/core/pulse';
import ShieldIcon from '@atlaskit/icon/core/shield';
import TimelineIcon from '@atlaskit/icon/core/timeline';
import LinkIcon from '@atlaskit/icon/core/link';
import ChartTrendIcon from '@atlaskit/icon/core/chart-trend';
import ClockIcon from '@atlaskit/icon/core/clock';
import AddIcon from '@atlaskit/icon/core/add';
import FlagIcon from '@atlaskit/icon/core/flag';
import UndoIcon from '@atlaskit/icon/core/undo';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CopyIcon from '@atlaskit/icon/core/copy';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import EpicIcon from '@atlaskit/icon/core/epic';
import { Page } from '../index';
import WatermelonPill from '../components/WatermelonPill';
import EarlyWarningReplay from './EarlyWarningReplay';
import {
  Button, Card, Heading, Subtle, Tabs, Segmented, SectionMessage, Lozenge, StatusLozenge,
  Spinner, Skeleton, IssueLink, IconTile, issueKeyFromRef, openUrl, askRovo,
} from '../ui/kit';
import { t, STATUS_LABEL } from '../ui/tokens';

type Verdict = 'WATERMELON' | 'BACKED' | 'PESSIMISTIC' | 'UNBACKED' | 'NO_UPDATES' | 'COMPUTING';

interface Signal {
  id: string;
  triggered: boolean;
  reason: string;
  weight: number;
  score: number;
  sourceLinks: string[];
}

interface GoalDetailData {
  goal: {
    ari: string; name: string; key: string | null; url: string | null; claimedState: string;
    latestUpdateAt: string | null; staleDays: number | null; targetDate: string | null;
  };
  verdict: Verdict;
  snapshot: {
    claimedState: string;
    evidenceState: string;
    gap: number;
    mismatchType: string | null;
    confidence: string;
    confidenceLabel: string;
    computedAt: string;
    claimedAt: string;
    signalsJson: Signal[];
    totalScore: number;
  } | null;
  thresholds: { onTrackMax: number; atRiskMax: number };
  updates: Array<{ id: string; state: string; createdAt: string }>;
  linkedKeys: string[];
  linkSources: Record<string, 'jira' | 'watermelon'>;
  baseUrl: string | null;
  replayEnabled: boolean;
}

const SIGNAL_ICON: Record<string, React.ComponentType<any>> = {
  S1: ChartTrendIcon,
  S2: ClockIcon,
  S3: AddIcon,
  S4: FlagIcon,
  S5: UndoIcon,
  S6: CalendarIcon,
};

export const SIGNAL_NAME: Record<string, string> = {
  S1: 'Progress vs. time',
  S2: 'Stalled work',
  S3: 'Scope growth',
  S4: 'Blockers',
  S5: 'Reopened work',
  S6: 'Slipped dates',
};

type TabId = 'evidence' | 'precheck' | 'replay' | 'work';

interface Props {
  goalAri: string;
  goalName: string;
  navigate: (page: Page) => void;
}

export default function GoalDetailPage({ goalAri, goalName, navigate }: Props) {
  const [data, setData] = useState<GoalDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>(() =>
    ((import.meta as any).env?.MODE === 'preview' && (new URLSearchParams(location.search).get('tab') as TabId)) || 'evidence');
  const polls = useRef(0);

  const load = () =>
    invoke<GoalDetailData>('getGoalDetail', { goalAri })
      .then((d) => { setData(d as GoalDetailData); setError(null); })
      .catch((e) => setError(e?.message ?? 'Could not load this goal.'));

  useEffect(() => { load(); }, [goalAri]);

  // While the evidence is computing, check again every 5 s for up to a minute.
  useEffect(() => {
    if (data?.verdict !== 'COMPUTING' || polls.current >= 12) return;
    const id = setTimeout(() => { polls.current += 1; load(); }, 5000);
    return () => clearTimeout(id);
  }, [data]);

  const name = data?.goal.name ?? goalName;

  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        <Breadcrumbs>
          <BreadcrumbsItem text="Goal audit" onClick={() => navigate({ name: 'portfolio' })} />
          <BreadcrumbsItem text={name} />
        </Breadcrumbs>
      </div>

      {error && <SectionMessage tone="danger" title="Couldn't load this goal">{error}</SectionMessage>}
      {!data && !error && <LoadingHeader />}

      {data && (
        <>
          <GoalHeader data={data} />
          <Tabs<TabId>
            value={tab}
            onChange={setTab}
            items={[
              { id: 'evidence', label: 'Evidence', icon: PulseIcon, count: data.snapshot?.signalsJson.filter((s) => s.triggered).length },
              { id: 'precheck', label: 'Owner pre-check', icon: ShieldIcon },
              { id: 'replay', label: 'Early-warning replay', icon: TimelineIcon },
              { id: 'work', label: 'Linked work', icon: LinkIcon, count: data.linkedKeys.length },
            ]}
          />
          {tab === 'evidence' && <EvidenceTab data={data} onLinkWork={() => setTab('work')} />}
          {tab === 'precheck' && <OwnerPreCheck goalAri={goalAri} />}
          {tab === 'replay' && (data.replayEnabled
            ? <EarlyWarningReplay goalAri={goalAri} />
            : <SectionMessage tone="info" title="The early-warning replay is turned off">A Jira admin can turn it on in Settings.</SectionMessage>)}
          {tab === 'work' && <LinkedWorkTab data={data} goalAri={goalAri} onChanged={load} />}
        </>
      )}
    </div>
  );
}

// ── Header: claim vs evidence ────────────────────────────────────────────────

function GoalHeader({ data }: { data: GoalDetailData }) {
  const { goal, snapshot: s, verdict, thresholds } = data;
  return (
    <Card style={{ marginBottom: 20 }} padding={20}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
            {goal.key && <Lozenge>{goal.key}</Lozenge>}
            {goal.targetDate && <Subtle>Target {formatDate(goal.targetDate)}</Subtle>}
          </div>
          <Heading level={1}>{goal.name}</Heading>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {goal.url && <Button iconAfter={LinkExternalIcon} onClick={() => openUrl(goal.url!)}>Open in Goals</Button>}
          <Button appearance="rovo" iconBefore={AiChatIcon} onClick={() => askRovo(`Explain goal ${goal.key ?? `"${goal.name}"`}: is its status backed by the Jira work, and what should I ask its owner?`)}>
            Ask Rovo
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <Panel label="The claim">
          {goal.latestUpdateAt ? <StatusLozenge status={goal.claimedState} bold /> : <Subtle>No status update yet</Subtle>}
          {goal.latestUpdateAt && (
            <div style={{ marginTop: 6, fontSize: 12, color: goal.staleDays !== null ? t.warning.text : t.textSubtlest, fontWeight: goal.staleDays !== null ? 600 : 400 }}>
              Posted {formatDate(goal.latestUpdateAt)}{goal.staleDays !== null ? ` · stale (${goal.staleDays} days)` : ''}
            </div>
          )}
        </Panel>
        <Panel label="The evidence">
          {verdict === 'COMPUTING' ? <Spinner label="Checking the Jira work…" />
            : s && verdict !== 'UNBACKED' ? (
              <>
                <StatusLozenge status={s.evidenceState} bold />
                <div style={{ marginTop: 6, fontSize: 12, color: t.textSubtlest }}>{s.confidenceLabel} · checked {formatRelative(s.computedAt)}</div>
              </>
            ) : <Subtle>No linked Jira work</Subtle>}
        </Panel>
        <Panel label="Verdict">
          <VerdictMark data={data} />
          {s?.mismatchType && verdict === 'WATERMELON' && (
            <div style={{ marginTop: 6, fontSize: 12, color: t.textSubtle }}>
              {s.mismatchType === 'CONTRADICTED_AT_POSTING'
                ? 'Contradicted when posted: the work already disagreed.'
                : 'Drift: true when posted, the work has slipped since.'}
            </div>
          )}
        </Panel>
      </div>

      {s && verdict !== 'UNBACKED' && verdict !== 'COMPUTING' && (
        <ScoreMeter score={s.totalScore} onTrackMax={thresholds.onTrackMax} atRiskMax={thresholds.atRiskMax} />
      )}
    </Card>
  );
}

function VerdictMark({ data }: { data: GoalDetailData }) {
  const { verdict, snapshot: s, goal } = data;
  if (verdict === 'COMPUTING') return <Spinner />;
  if (verdict === 'UNBACKED') return <Lozenge tone="warning">Unbacked claim</Lozenge>;
  if (verdict === 'NO_UPDATES') return <Lozenge>Nothing claimed yet</Lozenge>;
  if (!s) return null;
  return <WatermelonPill claimed={goal.claimedState} evidence={s.evidenceState} gap={s.gap} />;
}

function Panel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ background: t.surfaceSunken, borderRadius: t.radius, padding: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: t.textSubtlest, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  );
}

/** Evidence score on a bar split into the On track / At risk / Off track bands. */
function ScoreMeter({ score, onTrackMax, atRiskMax }: { score: number; onTrackMax: number; atRiskMax: number }) {
  const max = Math.max(atRiskMax + 4, score + 1, 13);
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: t.textSubtle, marginBottom: 6 }}>
        <span>Evidence score <strong style={{ color: t.text }}>{score}</strong></span>
        <span>0–{onTrackMax} on track · {onTrackMax + 1}–{atRiskMax} at risk · {atRiskMax + 1}+ off track</span>
      </div>
      <div style={{ position: 'relative', height: 8, borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
        <div style={{ width: pct(onTrackMax + 0.5), background: t.success.bg, borderRight: `1px solid ${t.surface}` }} />
        <div style={{ width: `calc(${pct(atRiskMax + 0.5)} - ${pct(onTrackMax + 0.5)})`, background: t.warning.bg, borderRight: `1px solid ${t.surface}` }} />
        <div style={{ flex: 1, background: t.danger.bg }} />
      </div>
      <div style={{ position: 'relative', height: 0 }}>
        <div
          aria-label={`Score ${score}`}
          style={{ position: 'absolute', top: -12, left: `calc(${pct(score)} - 6px)`, width: 12, height: 12, borderRadius: '50%', background: t.text, border: `2px solid ${t.surface}` }}
        />
      </div>
    </div>
  );
}

// ── Evidence tab ─────────────────────────────────────────────────────────────

function EvidenceTab({ data, onLinkWork }: { data: GoalDetailData; onLinkWork: () => void }) {
  const { verdict, snapshot: s, baseUrl, updates } = data;

  if (verdict === 'COMPUTING') {
    return <SectionMessage tone="info" title="Checking the linked Jira work">This takes a few seconds. The page updates on its own.</SectionMessage>;
  }
  if (verdict === 'NO_UPDATES') {
    return <SectionMessage tone="info" title="Nothing has been claimed yet">Post a status update on this goal in Atlassian Goals, and Watermelon will check it against the work.</SectionMessage>;
  }
  if (verdict === 'UNBACKED' || !s) {
    return (
      <SectionMessage
        tone="warning"
        title={`"${STATUS_LABEL[data.goal.claimedState] ?? data.goal.claimedState}" is claimed, but nothing backs it`}
        actions={<Button appearance="primary" iconBefore={LinkIcon} onClick={onLinkWork}>Link Jira work</Button>}
      >
        No Jira work is linked to this goal, so Watermelon can't check the claim. Link the goal's epics in Jira's
        <strong> Goals</strong> field (picked up within about 2 minutes), or add them here.
      </SectionMessage>
    );
  }

  const triggered = s.signalsJson.filter((x) => x.triggered).sort((a, b) => b.score - a.score);
  const quiet = s.signalsJson.filter((x) => !x.triggered);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(220px, 1fr)', gap: 20 }}>
      <div>
        <Heading level={3} style={{ marginBottom: 12 }}>
          {triggered.length === 0 ? 'No warning signals' : `${triggered.length} warning signal${triggered.length === 1 ? '' : 's'}`}
        </Heading>
        {triggered.length === 0 && <p style={{ color: t.textSubtle, marginTop: 0 }}>The linked work supports the claimed status.</p>}
        {triggered.map((sig) => (
          <Card key={sig.id} className="wm-rise" style={{ marginBottom: 10, borderLeft: `4px solid ${t.danger.border}` }} padding={14}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <IconTile icon={SIGNAL_ICON[sig.id] ?? FlagIcon} tone="danger" />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <strong>{SIGNAL_NAME[sig.id] ?? sig.id}</strong>
                  <Lozenge>{sig.id}</Lozenge>
                </div>
              </div>
              <span style={{ fontWeight: 700, color: t.danger.text, background: t.danger.bg, borderRadius: 10, padding: '1px 8px' }}>+{sig.score}</span>
            </div>
            <p style={{ margin: '8px 0 8px 44px', color: t.textSubtle }}>{sig.reason}</p>
            {sig.sourceLinks.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginLeft: 44 }}>
                <Subtle>Evidence</Subtle>
                {sig.sourceLinks.map((ref) => {
                  const key = issueKeyFromRef(ref);
                  return key ? <IssueLink key={ref} issueKey={key} baseUrl={baseUrl} /> : <Subtle key={ref}>{ref}</Subtle>;
                })}
              </div>
            )}
          </Card>
        ))}

        {quiet.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <Subtle style={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3 }}>Checked, no problem found</Subtle>
            {quiet.map((sig) => (
              <div key={sig.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${t.border}`, fontSize: 13 }}>
                <span style={{ color: t.success.text, display: 'flex' }}><CheckCircleIcon label="" color="currentColor" /></span>
                <span style={{ fontWeight: 600, minWidth: 130 }}>{SIGNAL_NAME[sig.id] ?? sig.id}</span>
                <span style={{ color: t.textSubtle, flex: 1 }}>{sig.reason}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <Heading level={3} style={{ marginBottom: 12 }}>Status history</Heading>
        <Card padding={12}>
          {updates.length === 0 && <Subtle>No updates.</Subtle>}
          {updates.slice(0, 8).map((u, i) => (
            <div key={u.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderBottom: i < Math.min(updates.length, 8) - 1 ? `1px solid ${t.border}` : 'none' }}>
              <span style={{ fontSize: 12, color: t.textSubtlest, minWidth: 84 }}>{formatDate(u.createdAt)}</span>
              <StatusLozenge status={u.state} />
              {i === 0 && <Subtle>latest</Subtle>}
            </div>
          ))}
        </Card>
        <p style={{ fontSize: 12, color: t.textSubtlest }}>
          Evidence is computed by fixed rules from the Jira change history, not by AI. Every warning links to the issues behind it.
        </p>
      </div>
    </div>
  );
}

// ── Linked work tab ──────────────────────────────────────────────────────────

function LinkedWorkTab({ data, goalAri, onChanged }: { data: GoalDetailData; goalAri: string; onChanged: () => void }) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const link = () => {
    const keys = input.split(/[\s,]+/).map((k) => k.trim().toUpperCase()).filter(Boolean);
    if (!keys.length) return;
    setBusy(true);
    setMsg(null);
    invoke('linkWorkToGoal', { goalAri, issueKeys: keys })
      .then(() => {
        setInput('');
        setMsg({ tone: 'success', text: `Linked ${keys.join(', ')}. Recomputing the evidence…` });
        onChanged();
      })
      .catch((e) => setMsg({ tone: 'danger', text: e?.message ?? 'Could not link the work.' }))
      .finally(() => setBusy(false));
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <p style={{ color: t.textSubtle, marginTop: 0 }}>
        Watermelon checks these items and every issue under them. Epics linked in Jira's <strong>Goals</strong> field are picked up automatically.
      </p>
      {data.linkedKeys.length === 0 ? (
        <Card padding={16} style={{ marginBottom: 16 }}><Subtle>Nothing linked yet.</Subtle></Card>
      ) : (
        <Card padding={0} style={{ marginBottom: 16 }}>
          {data.linkedKeys.map((k, i) => (
            <div key={k} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 14px', borderTop: i ? `1px solid ${t.border}` : 'none' }}>
              <span style={{ color: t.discovery.text, display: 'flex' }}><EpicIcon label="" color="currentColor" /></span>
              <IssueLink issueKey={k} baseUrl={data.baseUrl} />
              <div style={{ flex: 1 }} />
              <Lozenge tone={data.linkSources[k] === 'jira' ? 'info' : 'neutralTone'}>
                {data.linkSources[k] === 'jira' ? 'Linked in Jira' : 'Linked in Watermelon'}
              </Lozenge>
            </div>
          ))}
        </Card>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <Textfield
            placeholder="Add epic or issue keys, e.g. MSD-27, MSD-30"
            aria-label="Issue keys to link"
            value={input}
            onChange={(e) => setInput((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => { if (e.key === 'Enter') link(); }}
          />
        </div>
        <Button appearance="primary" iconBefore={LinkIcon} onClick={link} loading={busy} disabled={!input.trim()}>Link work</Button>
      </div>
      {msg && <div style={{ marginTop: 10, color: t[msg.tone].text, fontSize: 13 }}>{msg.text}</div>}
    </div>
  );
}

// ── Owner pre-check ──────────────────────────────────────────────────────────

function OwnerPreCheck({ goalAri }: { goalAri: string }) {
  const [proposed, setProposed] = useState<'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK'>('ON_TRACK');
  const [result, setResult] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);

  const check = () => {
    setChecking(true);
    setCopied(false);
    invoke('checkUpdate', { goal: goalAri, proposedStatus: proposed })
      .then((r) => setResult(r))
      .catch((e) => setResult({ error: e?.message ?? 'The check failed.' }))
      .finally(() => setChecking(false));
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <p style={{ color: t.textSubtle, marginTop: 0 }}>
        Before you post an update, check whether the Jira work supports the status you plan to post. Nothing is posted from here.
      </p>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <span style={{ fontWeight: 600 }}>I plan to post</span>
        <Segmented
          label="Planned status"
          value={proposed}
          onChange={(v) => { setProposed(v); setResult(null); }}
          options={[
            { id: 'ON_TRACK', label: 'On track', tone: 'success' },
            { id: 'AT_RISK', label: 'At risk', tone: 'warning' },
            { id: 'OFF_TRACK', label: 'Off track', tone: 'danger' },
          ]}
        />
        <Button appearance="primary" iconBefore={ShieldIcon} onClick={check} loading={checking}>Check it</Button>
      </div>

      {result && (result.error || result.status) && (
        <SectionMessage tone="info">{result.error ?? result.message}</SectionMessage>
      )}
      {result && !result.error && !result.status && (
        <SectionMessage
          tone={result.supported ? 'success' : 'warning'}
          title={result.supported ? 'The evidence supports this status' : `The evidence points to ${result.evidenceStatus}`}
        >
          <p style={{ margin: '0 0 8px' }}>{result.message}</p>
          {result.suggestedWording && (
            <div style={{ background: t.surface, borderRadius: t.radius, padding: 12, border: `1px solid ${t.border}` }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
                <Subtle style={{ fontWeight: 600, flex: 1 }}>Suggested wording</Subtle>
                <Button size="sm" appearance="subtle" iconBefore={copied ? CheckCircleIcon : CopyIcon} onClick={() => copy(result.suggestedWording)}>{copied ? 'Copied' : 'Copy'}</Button>
              </div>
              <div style={{ fontStyle: 'italic' }}>{result.suggestedWording}</div>
            </div>
          )}
        </SectionMessage>
      )}
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function LoadingHeader() {
  return (
    <Card padding={20}>
      <Skeleton width={120} height={14} style={{ marginBottom: 10 }} />
      <Skeleton width="60%" height={26} style={{ marginBottom: 20 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        <Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} />
      </div>
    </Card>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRelative(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`;
}

import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import { Card, Heading, Subtle, SectionMessage, Spinner, StatusLozenge } from '../ui/kit';
import { t, STATUS_LABEL } from '../ui/tokens';

interface TimelinePoint {
  date: string;
  claimedState?: string;
  claimInForce?: string;
  evidenceState: string;
  evidenceScore: number;
}

interface ReplayData {
  available: boolean;
  reason?: string;
  timeline?: TimelinePoint[];
  latestClaimedState?: string;
  warning?: { alertDate: string; alertState: string; caughtUpDate?: string; days: number; ongoing: boolean } | null;
}

const LEVEL: Record<string, number> = { ON_TRACK: 0, AT_RISK: 1, OFF_TRACK: 2 };

export default function EarlyWarningReplay({ goalAri }: { goalAri: string }) {
  const [data, setData] = useState<ReplayData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<ReplayData>('getEarlyWarningReplay', { goalAri })
      .then((d) => setData(d as ReplayData))
      .catch((e) => setError(e?.message ?? 'The replay failed.'));
  }, [goalAri]);

  if (error) return <SectionMessage tone="danger" title="Couldn't build the replay">{error}</SectionMessage>;
  if (!data) return <div style={{ padding: 32 }}><Spinner label="Rebuilding each day from the Jira change history…" /></div>;
  if (!data.available) return <SectionMessage tone="info" title="The replay isn't available yet">{data.reason}</SectionMessage>;

  const { timeline = [], latestClaimedState = 'ON_TRACK', warning } = data;
  const lower = (s?: string) => (STATUS_LABEL[s ?? ''] ?? s ?? '').toLowerCase();
  const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
  const updates = timeline.filter((p) => p.claimedState);

  return (
    <div>
      {warning ? (
        <Card padding={24} style={{ marginBottom: 20, borderLeft: `6px solid ${warning.ongoing ? t.danger.border : t.discovery.border}` }}>
          <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1, color: warning.ongoing ? t.danger.text : t.discovery.text }}>
              {days(warning.days)}
            </div>
            <div style={{ flex: 1, minWidth: 260, fontSize: 16, lineHeight: 1.45 }}>
              {warning.ongoing ? (
                <>The work has said <strong>{lower(warning.alertState)}</strong> since <strong>{fmt(warning.alertDate)}</strong>.
                  The latest update still says <strong>{lower(latestClaimedState)}</strong>.</>
              ) : (
                <>The work turned <strong>{lower(warning.alertState)}</strong> on <strong>{fmt(warning.alertDate)}</strong>,
                  {' '}{days(warning.days)} before an update said so ({fmt(warning.caughtUpDate!)}).</>
              )}
              <div style={{ marginTop: 6 }}>
                <Subtle>{warning.ongoing ? 'Still open: this is how long the status has trailed the work.' : 'This is how early Watermelon would have warned.'}</Subtle>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <SectionMessage tone="success" title="The status never trailed the work on this timeline">
          On every day, the evidence was no worse than the claim in force.
        </SectionMessage>
      )}

      <Card padding={20} style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12, flexWrap: 'wrap' }}>
          <Heading level={3} style={{ flex: 1 }}>Claim vs. evidence, day by day</Heading>
          <Legend color={t.info.border} label="Claimed status" />
          <Legend color={t.danger.border} dashed label="Evidence" />
          <Legend color={t.danger.bg} block label="Claim ahead of the work" />
        </div>
        <TimelineChart timeline={timeline} />
      </Card>

      <Heading level={3} style={{ marginBottom: 12 }}>Status updates on this timeline</Heading>
      <Card padding={0}>
        {updates.map((p, i) => {
          const gap = (LEVEL[p.evidenceState] ?? 0) - (LEVEL[p.claimedState!] ?? 0);
          return (
            <div key={p.date} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 14px', borderTop: i ? `1px solid ${t.border}` : 'none' }}>
              <span style={{ minWidth: 96, color: t.textSubtlest, fontSize: 12 }}>{fmt(p.date)}</span>
              <Subtle>Claimed</Subtle><StatusLozenge status={p.claimedState!} />
              <Subtle>Evidence that day</Subtle><StatusLozenge status={p.evidenceState} />
              {gap > 0 && <span style={{ color: t.danger.text, fontWeight: 600, fontSize: 12 }}>Claim ahead of the work by end of day</span>}
            </div>
          );
        })}
      </Card>
    </div>
  );
}

function Legend({ color, label, dashed, block }: { color: string; label: string; dashed?: boolean; block?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: t.textSubtle }}>
      {block
        ? <span style={{ width: 14, height: 10, background: color, borderRadius: 2 }} />
        : <span style={{ width: 18, borderTop: `3px ${dashed ? 'dashed' : 'solid'} ${color}` }} />}
      {label}
    </span>
  );
}

function TimelineChart({ timeline }: { timeline: TimelinePoint[] }) {
  if (timeline.length === 0) return null;

  const W = 800;
  const H = 180;
  const left = 70;
  const right = 12;
  const top = 12;
  const bottom = 28;
  const innerW = W - left - right;
  const innerH = H - top - bottom;

  const x = (i: number) => left + (timeline.length === 1 ? innerW / 2 : (i / (timeline.length - 1)) * innerW);
  const y = (s?: string) => top + (1 - (LEVEL[s ?? 'ON_TRACK'] ?? 0) / 2) * innerH;
  // Step lines: the value holds until the next day.
  const step = (get: (p: TimelinePoint) => string | undefined) =>
    timeline.map((p, i) => `${i === 0 ? 'M' : `L ${x(i)} ${y(get(timeline[i - 1]))} L`} ${x(i)} ${y(get(p))}`).join(' ');

  const claimPath = step((p) => p.claimInForce ?? p.evidenceState);
  const evidencePath = step((p) => p.evidenceState);

  // Shade days where the evidence is worse than the claim.
  const gaps = timeline.map((p, i) => ({ i, on: (LEVEL[p.evidenceState] ?? 0) > (LEVEL[p.claimInForce ?? ''] ?? 0) }));
  // Each day's value holds until the next day, so a gap day spans x(i)..x(i+1).
  const spanEnd = (i: number) => (i + 1 < timeline.length ? x(i + 1) : W - right);

  const tickEvery = Math.max(1, Math.ceil(timeline.length / 8));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Claimed status and evidence status over time">
      {gaps.filter((g) => g.on).map((g) => (
        <rect key={g.i} x={x(g.i)} y={top} width={Math.max(2, spanEnd(g.i) - x(g.i))} height={innerH} fill={t.danger.bg} />
      ))}

      {['ON_TRACK', 'AT_RISK', 'OFF_TRACK'].map((s) => (
        <g key={s}>
          <line x1={left} x2={W - right} y1={y(s)} y2={y(s)} stroke={t.border} strokeDasharray="2 4" />
          <text x={left - 8} y={y(s) + 4} textAnchor="end" fontSize={11} fill={t.textSubtlest}>{STATUS_LABEL[s]}</text>
        </g>
      ))}

      {timeline.map((p, i) => (i % tickEvery === 0 || i === timeline.length - 1) && (
        <text key={p.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill={t.textSubtlest}>{p.date.slice(5)}</text>
      ))}

      <path d={evidencePath} fill="none" stroke={t.danger.border} strokeWidth={2.5} strokeDasharray="6 4" />
      <path d={claimPath} fill="none" stroke={t.info.border} strokeWidth={3} />

      {timeline.map((p, i) => p.claimedState && (
        <g key={`u-${p.date}`}>
          <circle cx={x(i)} cy={y(p.claimedState)} r={6} fill={t.info.border} stroke={t.surface} strokeWidth={2} />
          <title>{`Update on ${p.date}: ${STATUS_LABEL[p.claimedState] ?? p.claimedState}`}</title>
        </g>
      ))}
    </svg>
  );
}

function fmt(date: string): string {
  return new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

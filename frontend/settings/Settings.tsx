import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import AkToggle from '@atlaskit/toggle';
import Textfield from '@atlaskit/textfield';
import UndoIcon from '@atlaskit/icon/core/undo';
import LockLockedIcon from '@atlaskit/icon/core/lock-locked';
import { Page } from '../index';
import { Button, Card, Heading, Subtle, SectionMessage, Spinner } from '../ui/kit';
import { t } from '../ui/tokens';

interface Settings {
  onTrackMax: number;
  atRiskMax: number;
  stalledWorkingDays: number;
  stalledCalendarDays: number;
  scopeGrowthThreshold: number;
  progressGapThreshold: number;
  featureFlags: { earlyWarningReplay: boolean; historyPatterns: boolean; dependencyRisk: boolean };
  /** Set by the backend: true when the current user is a Jira admin. */
  canEdit?: boolean;
}

const DEFAULTS = { onTrackMax: 3, atRiskMax: 6, stalledWorkingDays: 3, stalledCalendarDays: 10, scopeGrowthThreshold: 0.15, progressGapThreshold: 0.25 };

interface Props {
  navigate: (page: Page) => void;
}

export default function SettingsPage({ navigate }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    invoke<Settings>('getSettings')
      .then((s) => { setSettings(s as Settings); setSaved(s as Settings); })
      .catch((e) => setLoadError(e?.message ?? 'Could not load settings.'));
  }, []);

  if (loadError) return <SectionMessage tone="danger" title="Couldn't load settings">{loadError}</SectionMessage>;
  if (!settings) return <div style={{ padding: 48, textAlign: 'center' }}><Spinner label="Loading settings…" /></div>;

  const readOnly = settings.canEdit === false;
  const dirty = JSON.stringify(strip(settings)) !== JSON.stringify(strip(saved));
  const invalid = settings.atRiskMax <= settings.onTrackMax;

  const set = <K extends keyof Settings>(key: K, val: Settings[K]) => {
    setMessage(null);
    setSettings((s) => (s ? { ...s, [key]: val } : s));
  };

  const save = () => {
    setSaving(true);
    setMessage(null);
    invoke<Settings>('saveSettings', strip(settings) as unknown as Settings)
      .then((u) => {
        const next = { ...(u as Settings), canEdit: settings.canEdit };
        setSettings(next);
        setSaved(next);
        setMessage({ tone: 'success', text: 'Saved. Evidence is recomputed with these rules over the next few minutes.' });
      })
      .catch((e) => setMessage({ tone: 'danger', text: e?.message ?? 'Could not save settings.' }))
      .finally(() => setSaving(false));
  };

  const resetDefaults = () => {
    setMessage(null);
    setSettings((s) => (s ? { ...s, ...DEFAULTS } : s));
  };

  return (
    <div style={{ maxWidth: 760 }}>
      <Heading level={1}>Scoring rules</Heading>
      <p style={{ color: t.textSubtle, margin: '6px 0 20px' }}>
        The scoring rules are public: every goal shows which signals fired and how many points each added.
      </p>

      {readOnly && (
        <SectionMessage tone="info" title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><LockLockedIcon label="" color="currentColor" />Only Jira administrators can change these rules</span>}>
          You can see the rules every goal is scored with.
        </SectionMessage>
      )}

      <Section title="Status bands" description="How the evidence score maps to a status.">
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <Band tone="success" label="On track" range={`0–${settings.onTrackMax}`} />
          <Band tone="warning" label="At risk" range={`${settings.onTrackMax + 1}–${settings.atRiskMax}`} />
          <Band tone="danger" label="Off track" range={`${settings.atRiskMax + 1}+`} />
        </div>
        <NumberRow label="On track up to" unit="points" value={settings.onTrackMax} min={0} max={20} disabled={readOnly} onChange={(v) => set('onTrackMax', v)} />
        <NumberRow label="At risk up to" unit="points" value={settings.atRiskMax} min={1} max={30} disabled={readOnly} onChange={(v) => set('atRiskMax', v)} />
        {invalid && <div style={{ color: t.danger.text, fontSize: 13, marginTop: 6 }}>"At risk up to" must be higher than "On track up to".</div>}
      </Section>

      <Section title="Signal rules" description="When each signal fires. Weights are fixed so scores stay comparable across sites.">
        <NumberRow label="S1 Progress vs. time: fires when work done trails time elapsed by more than" unit="%"
          value={Math.round(settings.progressGapThreshold * 100)} min={1} max={100} disabled={readOnly}
          onChange={(v) => set('progressGapThreshold', v / 100)} weight={3} />
        <NumberRow label="S2 Stalled work: an item is stalled after no change for" unit="working days"
          value={settings.stalledWorkingDays} min={1} max={30} disabled={readOnly}
          onChange={(v) => set('stalledWorkingDays', v)} weight={2} />
        <NumberRow label="S2 Stalled work: and at least" unit="calendar days"
          value={settings.stalledCalendarDays} min={1} max={90} disabled={readOnly}
          onChange={(v) => set('stalledCalendarDays', v)} />
        <NumberRow label="S3 Scope growth: fires when items added since the update exceed" unit="%"
          value={Math.round(settings.scopeGrowthThreshold * 100)} min={1} max={500} disabled={readOnly}
          onChange={(v) => set('scopeGrowthThreshold', v / 100)} weight={2} />
        <FixedRow label="S4 Blockers: a linked epic or one of its items is flagged or blocked" weight={2} />
        <FixedRow label="S5 Reopened work: an item moved out of Done after the update" weight={1} />
        <FixedRow label="S6 Slipped dates: an epic due date moved 5+ working days later after the update" weight={3} />
      </Section>

      <Section title="Features">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>Early-warning replay</div>
            <Subtle>Rebuilds the evidence day by day and shows how many days it warned before the status changed.</Subtle>
          </div>
          <Toggle
            checked={settings.featureFlags.earlyWarningReplay}
            disabled={readOnly}
            onChange={(v) => set('featureFlags', { ...settings.featureFlags, earlyWarningReplay: v })}
            label="Early-warning replay"
          />
        </div>
      </Section>

      {!readOnly && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'sticky', bottom: 0, background: t.surface, padding: '12px 0', borderTop: `1px solid ${t.border}` }}>
          <Button appearance="primary" onClick={save} loading={saving} disabled={!dirty || invalid}>Save changes</Button>
          <Button appearance="subtle" iconBefore={UndoIcon} onClick={resetDefaults} disabled={saving}>Restore defaults</Button>
          {message && <span style={{ color: t[message.tone].text, fontSize: 13 }}>{message.text}</span>}
          {!message && dirty && <Subtle>Unsaved changes</Subtle>}
        </div>
      )}
    </div>
  );
}

function strip(s: Settings | null) {
  if (!s) return null;
  const { canEdit, ...rest } = s;
  return rest;
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card style={{ marginBottom: 16 }} padding={20}>
      <Heading level={3}>{title}</Heading>
      {description && <p style={{ margin: '4px 0 12px', color: t.textSubtlest, fontSize: 13 }}>{description}</p>}
      {children}
    </Card>
  );
}

function Band({ tone, label, range }: { tone: 'success' | 'warning' | 'danger'; label: string; range: string }) {
  return (
    <div style={{ flex: 1, background: t[tone].bg, color: t[tone].text, borderRadius: t.radius, padding: '8px 12px' }}>
      <div style={{ fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 12 }}>score {range}</div>
    </div>
  );
}

function NumberRow({ label, unit, value, min, max, disabled, onChange, weight }: {
  label: string; unit: string; value: number; min: number; max: number; disabled?: boolean; onChange: (v: number) => void; weight?: number;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: `1px solid ${t.border}` }}>
      <div style={{ flex: 1 }}>{label}</div>
      <div style={{ width: 88 }}>
        <Textfield
          type="number"
          isCompact
          value={value}
          min={min}
          max={max}
          isDisabled={disabled}
          aria-label={label}
          onChange={(e) => {
            const n = Number((e.target as HTMLInputElement).value);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
        />
      </div>
      <span style={{ width: 96, color: t.textSubtlest, fontSize: 13 }}>{unit}</span>
      <span style={{ width: 52, textAlign: 'right' }}>{weight !== undefined && <Subtle>+{weight} pts</Subtle>}</span>
    </div>
  );
}

function FixedRow({ label, weight }: { label: string; weight: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: `1px solid ${t.border}` }}>
      <div style={{ flex: 1, color: t.textSubtle }}>{label}</div>
      <span style={{ width: 52, textAlign: 'right' }}><Subtle>+{weight} pts</Subtle></span>
    </div>
  );
}

function Toggle({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return <AkToggle isChecked={checked} isDisabled={disabled} onChange={() => onChange(!checked)} label={label} size="large" />;
}

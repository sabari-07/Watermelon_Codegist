import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import Select from '@atlaskit/select';
import DatabaseIcon from '@atlaskit/icon/core/database';
import LinkIcon from '@atlaskit/icon/core/link';
import TimelineIcon from '@atlaskit/icon/core/timeline';
import LinkExternalIcon from '@atlaskit/icon/core/link-external';
import DeleteIcon from '@atlaskit/icon/core/delete';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import RefreshIcon from '@atlaskit/icon/core/refresh';
import { Page } from '../index';
import { Button, Card, Heading, Subtle, SectionMessage, Lozenge, StatusLozenge, Spinner, Field, openUrl } from '../ui/kit';
import { t } from '../ui/tokens';

interface GoalOption { ari: string; key: string | null; name: string; claimedState: string; hasUpdates: boolean; url: string | null }
interface ProjectOption { key: string; name: string; hasDueDate: boolean }

interface SetupStatus {
  userId: string;
  twgAvailable: boolean;
  twgMessage: string;
  demoState: { projectKey: string; stage: string; createdIssueKeys: string[] } | null;
  goals: GoalOption[];
  projects: ProjectOption[];
}

interface LogLine { at: string; tone: 'success' | 'warning' | 'danger' | 'neutral'; text: string }

interface Props {
  navigate: (page: Page) => void;
}

export default function SetupPage({ navigate }: Props) {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [projectKey, setProjectKey] = useState('');
  const [goalAri, setGoalAri] = useState('');
  const [busy, setBusy] = useState<null | 'seed' | 'link' | 'simulate' | 'reset'>(null);
  const [linked, setLinked] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);

  const addLog = (tone: LogLine['tone'], text: string) =>
    setLog((prev) => [{ at: new Date().toLocaleTimeString(), tone, text }, ...prev]);

  const loadStatus = () =>
    invoke<SetupStatus>('getSetupStatus')
      .then((s) => {
        const st = s as SetupStatus;
        setStatus(st);
        setLoadError(null);
        setProjectKey((cur) => cur || st.projects.find((p) => p.hasDueDate)?.key || st.projects[0]?.key || '');
        setGoalAri((cur) => cur || (st.goals.find((g) => g.claimedState === 'ON_TRACK') ?? st.goals[0])?.ari || '');
      })
      .catch((e) => setLoadError(e?.message ?? 'Could not check the setup.'));

  useEffect(() => { loadStatus(); }, []);

  if (loadError) return <SectionMessage tone="danger" title="Couldn't check the setup" actions={<Button onClick={loadStatus}>Try again</Button>}>{loadError}</SectionMessage>;
  if (!status) return <div style={{ padding: 48, textAlign: 'center' }}><Spinner label="Checking your site…" /></div>;

  const demo = status.demoState;
  const seeded = !!demo && demo.stage !== 'failed' && demo.stage !== 'resetting';
  const simulated = demo?.stage === 'simulated';
  const goal = status.goals.find((g) => g.ari === goalAri);
  const project = status.projects.find((p) => p.key === projectKey);

  const seed = () => {
    setBusy('seed');
    invoke<{ epicKeys: string[]; allKeys: string[]; warnings?: string[] }>('loadDemoData', { projectKey })
      .then((r) => {
        const d = r as { epicKeys: string[]; allKeys: string[]; warnings?: string[] };
        addLog('success', `Created ${d.allKeys.length} issues in ${projectKey} (epics ${d.epicKeys.join(', ')}).`);
        (d.warnings ?? []).forEach((w) => addLog('warning', w));
        setLinked(false);
        return loadStatus();
      })
      .catch((e) => addLog('danger', `Load failed: ${e?.message}`))
      .finally(() => setBusy(null));
  };

  const link = () => {
    if (!demo) return;
    const epics = demo.createdIssueKeys.slice(0, 3); // the seed saves epics first
    setBusy('link');
    invoke<{ linked: number; goalName: string }>('linkWorkToGoal', { goalAri, issueKeys: epics })
      .then((r) => {
        addLog('success', `Linked ${epics.join(', ')} to "${(r as { goalName: string }).goalName}".`);
        setLinked(true);
      })
      .catch((e) => addLog('danger', `Link failed: ${e?.message}`))
      .finally(() => setBusy(null));
  };

  const simulate = () => {
    setBusy('simulate');
    invoke<{ changes: string[] }>('simulateWeek')
      .then((r) => {
        (r as { changes: string[] }).changes.forEach((c) => addLog(c.startsWith('✕') ? 'danger' : c.startsWith('⚠') ? 'warning' : 'neutral', c));
        return loadStatus();
      })
      .catch((e) => addLog('danger', `Simulation failed: ${e?.message}`))
      .finally(() => setBusy(null));
  };

  const reset = () => {
    setBusy('reset');
    setConfirmReset(false);
    invoke<{ deleted: number; remaining: number; message: string }>('resetDemo')
      .then((r) => {
        const d = r as { remaining: number; message: string };
        addLog(d.remaining ? 'warning' : 'success', d.message);
        setLinked(false);
        return loadStatus();
      })
      .catch((e) => addLog('danger', `Reset failed: ${e?.message}`))
      .finally(() => setBusy(null));
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 24 }}>
      <div>
        <Heading level={1}>Run the 5-minute demo</Heading>
        <p style={{ color: t.textSubtle, margin: '6px 0 20px' }}>
          Load realistic Jira work, claim "On track" on a goal, then let a week of slippage happen. Watermelon catches the gap.
          Every issue created here is prefixed <code>[WM Demo]</code> and can be removed with one click.
        </p>

        <Step n={1} title="Connect to your goals" done={status.twgAvailable} failed={!status.twgAvailable}>
          <p style={{ margin: 0, color: status.twgAvailable ? t.textSubtle : t.danger.text }}>{status.twgMessage}</p>
          {!status.twgAvailable && <Button size="sm" iconBefore={RefreshIcon} onClick={loadStatus} style={{ marginTop: 8 }}>Check again</Button>}
        </Step>

        <Step n={2} title="Load demo work into a Jira project" done={seeded}>
          {seeded ? (
            <p style={{ margin: 0, color: t.textSubtle }}>
              {demo!.createdIssueKeys.length} demo issues in <strong>{demo!.projectKey}</strong>: 3 epics, their stories and one blocking platform task.
            </p>
          ) : (
            <>
              {demo && <SectionMessage tone="warning" title="A previous demo didn't finish">Reset it below before loading again.</SectionMessage>}
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <Field label="Jira project">
                  <Select<{ label: string; value: string; hasDueDate: boolean }>
                    inputId="wm-project"
                    aria-label="Jira project"
                    placeholder={status.projects.length ? 'Choose a project' : 'No suitable project found'}
                    isDisabled={!!busy || !!demo}
                    options={status.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key, hasDueDate: p.hasDueDate }))}
                    value={project ? { label: `${project.name} (${project.key})`, value: project.key, hasDueDate: project.hasDueDate } : null}
                    onChange={(o) => o && setProjectKey(o.value)}
                    formatOptionLabel={(o) => (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {o.label}
                        {o.hasDueDate && <Lozenge tone="success">Recommended</Lozenge>}
                      </span>
                    )}
                  />
                </Field>
                <Button appearance="primary" iconBefore={DatabaseIcon} onClick={seed} loading={busy === 'seed'} disabled={!projectKey || !!busy || !!demo}>
                  Load demo work
                </Button>
              </div>
              <Subtle style={{ display: 'block', marginTop: 6, color: project && !project.hasDueDate ? t.warning.text : undefined }}>
                {project && !project.hasDueDate
                  ? 'This project has no Due date on its screens, so the slipped-date signal won\'t fire. Pick a "recommended" project for the full demo.'
                  : 'Software projects with Epic and Story types. "Recommended" ones have Due date on their screens.'}
              </Subtle>
              {busy === 'seed' && <Subtle style={{ display: 'block', marginTop: 8 }}>Creating about 21 issues. This takes 15–20 seconds.</Subtle>}
            </>
          )}
        </Step>

        <Step n={3} title='Post an "On track" update on a goal' done={seeded && linked}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <Field label="Goal">
              <Select<{ label: string; value: string; g: GoalOption }>
                inputId="wm-goal"
                aria-label="Goal"
                placeholder={status.goals.length ? 'Choose a goal' : 'No goals found'}
                isDisabled={!!busy}
                options={status.goals.map((g) => ({ label: `${g.name}${g.key ? ` (${g.key})` : ''}`, value: g.ari, g }))}
                value={goal ? { label: `${goal.name}${goal.key ? ` (${goal.key})` : ''}`, value: goal.ari, g: goal } : null}
                onChange={(o) => { if (o) { setGoalAri(o.value); setLinked(false); } }}
                formatOptionLabel={(o) => (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.label}</span>
                    {o.g.hasUpdates ? <StatusLozenge status={o.g.claimedState} /> : <Lozenge>No updates</Lozenge>}
                  </span>
                )}
              />
            </Field>
            {goal?.url && <Button iconAfter={LinkExternalIcon} onClick={() => openUrl(goal.url!)}>Open goal</Button>}
          </div>

          <p style={{ margin: '10px 0 0', color: t.textSubtle }}>
            In Atlassian Goals, click <strong>Update</strong>, choose <strong>On track</strong> and <strong>Post</strong>.
            Do this <em>after</em> step 2: Watermelon compares the work after the update with the work at the update.
          </p>
        </Step>

        <Step n={4} title="Link the demo epics to that goal" done={linked}>
          <p style={{ margin: '0 0 10px', color: t.textSubtle }}>
            This is the instant version of adding the epics to Jira's <strong>Goals</strong> field.
          </p>
          <Button appearance="primary" iconBefore={LinkIcon} onClick={link} loading={busy === 'link'} disabled={!seeded || !goalAri || !!busy}>
            Link {demo ? demo.createdIssueKeys.slice(0, 3).join(', ') : 'demo epics'}
          </Button>
        </Step>

        <Step n={5} title="Simulate one week of work" done={simulated} last>
          <p style={{ margin: '0 0 10px', color: t.textSubtle }}>
            Adds 9 stories, reopens 2 finished ones, moves an epic's due date 10 days later and flags a story as blocked.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button appearance="primary" iconBefore={TimelineIcon} onClick={simulate} loading={busy === 'simulate'} disabled={!seeded || simulated || !!busy}>
              Simulate one week
            </Button>
            {simulated && goal && (
              <Button appearance="discovery" iconAfter={ArrowRightIcon} onClick={() => navigate({ name: 'goal', goalAri: goal.ari, goalName: goal.name })}>See the result</Button>
            )}
          </div>
        </Step>

        {demo && (
          <Card style={{ marginTop: 24, borderLeft: `4px solid ${t.danger.border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <strong>Reset the demo</strong>
                <div style={{ color: t.textSubtle, fontSize: 13 }}>
                  Deletes the {demo.createdIssueKeys.length} <code>[WM Demo]</code> issues in {demo.projectKey} and their goal links. Your other work isn't touched.
                </div>
              </div>
              {confirmReset ? (
                <>
                  <Button appearance="danger" iconBefore={DeleteIcon} onClick={reset} loading={busy === 'reset'}>Delete {demo.createdIssueKeys.length} issues</Button>
                  <Button appearance="subtle" onClick={() => setConfirmReset(false)}>Cancel</Button>
                </>
              ) : (
                <Button onClick={() => setConfirmReset(true)} disabled={!!busy}>Reset demo…</Button>
              )}
            </div>
          </Card>
        )}
      </div>

      <aside>
        <Heading level={3} style={{ marginBottom: 12 }}>Activity</Heading>
        <Card padding={0}>
          {log.length === 0 && <div style={{ padding: 16 }}><Subtle>What each step does will show here.</Subtle></div>}
          {log.map((l, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, padding: '8px 12px', borderTop: i ? `1px solid ${t.border}` : 'none', fontSize: 13 }}>
              <span style={{ color: t.textSubtlest, fontSize: 11, minWidth: 64, paddingTop: 1 }}>{l.at}</span>
              <span style={{ color: l.tone === 'neutral' ? t.text : t[l.tone].text }}>{l.text}</span>
            </div>
          ))}
        </Card>
      </aside>
    </div>
  );
}

function Step({ n, title, done, failed, last, children }: {
  n: number; title: string; done?: boolean; failed?: boolean; last?: boolean; children: React.ReactNode;
}) {
  const color = failed ? t.danger.bold : done ? t.success.bold : t.neutral;
  return (
    <div style={{ display: 'flex', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%', background: color,
          color: done || failed ? t.textInverse : t.textSubtle, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: 13, flexShrink: 0,
        }}>
          {failed ? '!' : done ? '✓' : n}
        </div>
        {!last && <div style={{ width: 2, flex: 1, background: t.border, margin: '4px 0' }} />}
      </div>
      <div style={{ flex: 1, paddingBottom: last ? 0 : 20, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, minHeight: 28 }}>
          <strong style={{ fontSize: 15 }}>{title}</strong>
          {done && <Lozenge tone="success">Done</Lozenge>}
        </div>
        {children}
      </div>
    </div>
  );
}

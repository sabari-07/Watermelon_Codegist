import React from 'react';
import { router, rovo } from '@forge/bridge';
import AkButton, { IconButton as AkIconButton } from '@atlaskit/button/new';
import AkLozenge from '@atlaskit/lozenge';
import AkSectionMessage from '@atlaskit/section-message';
import AkSpinner from '@atlaskit/spinner';
import AkHeading from '@atlaskit/heading';
import AkTooltip from '@atlaskit/tooltip';
import { t, Tone, STATUS_TONE, STATUS_LABEL } from './tokens';

export { default as Tooltip } from '@atlaskit/tooltip';

// ── Global styles: only what Atlaskit doesn't cover (rows, skeletons) ────────

export const GLOBAL_CSS = `
  html, body { margin: 0; padding: 0; background: ${t.surface}; color: ${t.text}; }
  body { font-family: ${t.font}; font-size: 14px; line-height: 20px; -webkit-font-smoothing: antialiased; }
  .wm-row { cursor: pointer; transition: background 120ms ease; }
  .wm-row:hover { background: ${t.neutralSubtleHovered}; }
  .wm-row:focus-visible { outline: 2px solid ${t.borderFocused}; outline-offset: -2px; }
  .wm-card-btn { transition: box-shadow 150ms ease, transform 150ms ease; }
  .wm-card-btn:hover { box-shadow: ${t.shadowOverlay}; transform: translateY(-1px); }
  .wm-card-btn:focus-visible { outline: 2px solid ${t.borderFocused}; outline-offset: 2px; }
  .wm-issue { transition: background 120ms ease; }
  .wm-issue:hover { background: ${t.neutralHovered}; text-decoration: underline; }
  .wm-tab-btn:hover { color: ${t.text}; background: ${t.neutralSubtleHovered}; border-radius: 4px 4px 0 0; }
  .wm-nav-btn { transition: background 120ms ease, color 120ms ease; }
  .wm-nav-btn:hover { background: ${t.neutralSubtleHovered}; color: ${t.text}; }
  .wm-link { color: ${t.link}; background: none; border: none; padding: 0; cursor: pointer; font: inherit; }
  .wm-link:hover { text-decoration: underline; }
  @keyframes wm-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
  .wm-skeleton { background: ${t.neutral}; border-radius: 4px; animation: wm-pulse 1.4s ease-in-out infinite; }
  @keyframes wm-rise { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
  .wm-rise { animation: wm-rise 220ms ease-out both; }
`;

// ── Buttons (Atlaskit) ───────────────────────────────────────────────────────

type IconType = React.ComponentType<any>;

type ButtonProps = {
  appearance?: 'default' | 'primary' | 'subtle' | 'danger' | 'warning' | 'discovery' | 'rovo' | 'link';
  size?: 'md' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  selected?: boolean;
  iconBefore?: IconType;
  iconAfter?: IconType;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  children?: React.ReactNode;
  title?: string;
  style?: React.CSSProperties;
  fullWidth?: boolean;
};

export function Button({ appearance = 'default', size = 'md', loading, disabled, selected, iconBefore, iconAfter, onClick, children, title, style, fullWidth }: ButtonProps) {
  if (appearance === 'link') {
    return <button className="wm-link" onClick={onClick} disabled={disabled} title={title} style={style}>{children}</button>;
  }
  const btn = (
    <AkButton
      appearance={appearance}
      spacing={size === 'sm' ? 'compact' : 'default'}
      isLoading={loading}
      isDisabled={disabled}
      isSelected={selected}
      iconBefore={iconBefore as any}
      iconAfter={iconAfter as any}
      onClick={onClick as any}
      shouldFitContainer={fullWidth}
    >
      {children}
    </AkButton>
  );
  const wrapped = style ? <span style={{ display: 'inline-flex', ...style }}>{btn}</span> : btn;
  return title ? <AkTooltip content={title}>{wrapped}</AkTooltip> : wrapped;
}

export function IconButton({ icon, label, onClick, appearance = 'subtle' }: { icon: IconType; label: string; onClick?: () => void; appearance?: 'default' | 'subtle' | 'primary' }) {
  return (
    <AkTooltip content={label}>
      <AkIconButton icon={icon as any} label={label} appearance={appearance} onClick={onClick as any} />
    </AkTooltip>
  );
}

// ── Lozenges and status (Atlaskit) ───────────────────────────────────────────

const LOZENGE: Record<Tone, 'success' | 'moved' | 'removed' | 'inprogress' | 'new' | 'default'> = {
  success: 'success', warning: 'moved', danger: 'removed', info: 'inprogress', discovery: 'new', neutralTone: 'default',
};

export function Lozenge({ tone = 'neutralTone', bold, children, title }: { tone?: Tone; bold?: boolean; children: React.ReactNode; title?: string }) {
  const el = <AkLozenge appearance={LOZENGE[tone]} isBold={bold}>{children}</AkLozenge>;
  return title ? <AkTooltip content={title}><span>{el}</span></AkTooltip> : el;
}

export function StatusLozenge({ status, bold }: { status: string; bold?: boolean }) {
  return <Lozenge tone={STATUS_TONE[status] ?? 'neutralTone'} bold={bold}>{STATUS_LABEL[status] ?? status}</Lozenge>;
}

// ── Section message (Atlaskit) ───────────────────────────────────────────────

const SECTION: Record<Tone, 'information' | 'warning' | 'error' | 'success' | 'discovery'> = {
  info: 'information', warning: 'warning', danger: 'error', success: 'success', discovery: 'discovery', neutralTone: 'information',
};

export function SectionMessage({ tone = 'info', title, children, actions }: {
  tone?: Tone; title?: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 16 }} className="wm-rise">
      <AkSectionMessage appearance={SECTION[tone]} title={typeof title === 'string' ? title : undefined}>
        {typeof title !== 'string' && title && <div style={{ fontWeight: 600, marginBottom: 4 }}>{title}</div>}
        {children}
        {actions && <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{actions}</div>}
      </AkSectionMessage>
    </div>
  );
}

// ── Layout ───────────────────────────────────────────────────────────────────

export function Card({ children, style, padding = 16, className }: { children: React.ReactNode; style?: React.CSSProperties; padding?: number; className?: string }) {
  return (
    <div className={className} style={{ background: t.surfaceRaised, boxShadow: t.shadowRaised, borderRadius: t.radiusLarge, padding, ...style }}>
      {children}
    </div>
  );
}

export function Heading({ level = 2, children, style }: { level?: 1 | 2 | 3; children: React.ReactNode; style?: React.CSSProperties }) {
  const size = ({ 1: 'large', 2: 'medium', 3: 'small' } as const)[level];
  const as = (`h${level}` as 'h1' | 'h2' | 'h3');
  return <div style={style}><AkHeading size={size} as={as}>{children}</AkHeading></div>;
}

export function Subtle({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <span style={{ color: t.textSubtlest, fontSize: 12, ...style }}>{children}</span>;
}

/** Tab bar matching Atlaskit tabs (content is rendered by the caller). */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: Array<{ id: T; label: React.ReactNode; icon?: IconType; count?: number }> }) {
  return (
    <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: `2px solid ${t.border}`, marginBottom: 20 }}>
      {items.map((it) => {
        const active = it.id === value;
        const Icon = it.icon;
        return (
          <button
            key={it.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.id)}
            className="wm-tab-btn"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'none', border: 'none', padding: '8px 10px', marginBottom: -2, cursor: 'pointer',
              font: 'inherit', fontWeight: 500,
              color: active ? t.textSelected : t.textSubtle,
              borderBottom: `2px solid ${active ? t.textSelected : 'transparent'}`,
            }}
          >
            {Icon && <Icon label="" color="currentColor" />}
            {it.label}
            {it.count !== undefined && (
              <span style={{ background: active ? t.selected : t.neutral, color: active ? t.textSelected : t.textSubtle, borderRadius: 8, padding: '0 6px', fontSize: 12, fontWeight: 600 }}>{it.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Segmented choice: Atlaskit buttons with the selected state, as a radio group. */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: Array<{ id: T; label: string; tone?: Tone; icon?: IconType }>; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'inline-flex', gap: 4, padding: 3, borderRadius: 6, background: t.neutral }}>
      {options.map((o) => (
        <Button key={o.id} appearance={o.id === value ? 'default' : 'subtle'} selected={o.id === value} iconBefore={o.icon} onClick={() => onChange(o.id)}>
          {o.label}
        </Button>
      ))}
    </div>
  );
}

export function Field({ label, help, children }: { label: string; help?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: t.textSubtle }}>{label}</span>
      {children}
      {help && <span style={{ fontSize: 12, color: t.textSubtlest }}>{help}</span>}
    </div>
  );
}

export function Spinner({ label, size = 'small' }: { label?: string; size?: 'small' | 'medium' | 'large' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: t.textSubtlest }}>
      <AkSpinner size={size} label={label ?? 'Loading'} />
      {label}
    </span>
  );
}

export function Skeleton({ width = '100%', height = 16, style }: { width?: number | string; height?: number; style?: React.CSSProperties }) {
  return <div className="wm-skeleton" style={{ width, height, ...style }} />;
}

export function EmptyState({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 24px', color: t.textSubtle }} className="wm-rise">
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}><BrandMark size={72} /></div>
      <Heading level={2} style={{ marginBottom: 8 }}>{title}</Heading>
      {children && <div style={{ maxWidth: 520, margin: '0 auto' }}>{children}</div>}
      {actions && <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 20 }}>{actions}</div>}
    </div>
  );
}

/** Icon in a soft coloured tile, used on cards and in headers. */
export function IconTile({ icon: Icon, tone, size = 32 }: { icon: IconType; tone: Tone; size?: number }) {
  const c = t[tone];
  return (
    <span style={{ width: size, height: size, borderRadius: 8, background: c.bg, color: c.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Icon label="" color="currentColor" />
    </span>
  );
}

// ── Brand ────────────────────────────────────────────────────────────────────

/**
 * Slanted watermelon wedge: a circular sector around the tip, so the green
 * rind (the claim) only runs along the curved edge, around the red flesh
 * (the work).
 */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <g transform="rotate(-24 16 15)">
        <path d="M16 2 L2.58 21.9 A24 24 0 0 0 29.42 21.9 Z" fill="#1F845A" />
        <path d="M16 2 L3.93 19.9 A21.6 21.6 0 0 0 28.07 19.9 Z" fill="#BAF3DB" />
        <path d="M16 2 L4.6 18.9 A20.4 20.4 0 0 0 27.4 18.9 Z" fill="#E2483D" />
        <path d="M16 2 L4.6 18.9 A20.4 20.4 0 0 0 8.4 20.6 Z" fill="#FFFFFF" opacity="0.16" />
        <ellipse cx="12.6" cy="13.6" rx="1" ry="1.6" fill="#172B4D" transform="rotate(-18 12.6 13.6)" />
        <ellipse cx="19.4" cy="13.6" rx="1" ry="1.6" fill="#172B4D" transform="rotate(18 19.4 13.6)" />
        <ellipse cx="16" cy="17.6" rx="1" ry="1.6" fill="#172B4D" />
        <ellipse cx="10" cy="18.4" rx="1" ry="1.6" fill="#172B4D" transform="rotate(-26 10 18.4)" />
        <ellipse cx="22" cy="18.4" rx="1" ry="1.6" fill="#172B4D" transform="rotate(26 22 18.4)" />
      </g>
    </svg>
  );
}

// ── Links out of the iframe ──────────────────────────────────────────────────

/** Opens a URL in a new tab through Forge (plain anchors are blocked in the iframe). */
export function openUrl(url: string) {
  router.open(url).catch(() => window.open(url, '_blank', 'noopener'));
}

/** A Jira issue key that opens the issue. `baseUrl` comes from the backend. */
export function IssueLink({ issueKey, baseUrl }: { issueKey: string; baseUrl?: string | null }) {
  return (
    <AkTooltip content={`Open ${issueKey} in Jira`}>
      <button
        className="wm-issue"
        onClick={(e) => {
          e.stopPropagation();
          openUrl(baseUrl ? `${baseUrl}/browse/${issueKey}` : `/browse/${issueKey}`);
        }}
        style={{
          border: 'none',
          cursor: 'pointer',
          background: t.neutral,
          color: t.link,
          fontFamily: t.fontMono,
          fontSize: 12,
          fontWeight: 500,
          padding: '2px 6px',
          borderRadius: 4,
        }}
      >
        {issueKey}
      </button>
    </AkTooltip>
  );
}

/**
 * Opens Rovo Chat with the Watermelon agent and a ready-made question.
 * Resolves false when Rovo isn't available on this site.
 */
export async function askRovo(prompt: string): Promise<boolean> {
  try {
    await rovo.open({ type: 'forge', agentKey: 'wm-agent', agentName: 'Watermelon', prompt });
    return true;
  } catch {
    return false;
  }
}

/** Pulls the issue key out of the engine's `jira:issue:KEY` references. */
export function issueKeyFromRef(ref: string): string | null {
  return ref.match(/^jira:issue:(.+)$/)?.[1] ?? null;
}

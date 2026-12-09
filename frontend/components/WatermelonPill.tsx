import React from 'react';
import { t, STATUS_LABEL } from '../ui/tokens';

const COLOR: Record<string, string> = {
  ON_TRACK: t.success.border,
  AT_RISK: t.warning.border,
  OFF_TRACK: t.danger.border,
};

interface Props {
  claimed: string;
  evidence: string;
  gap: number;
}

/**
 * The verdict mark: a ring in the claimed colour around the evidence colour,
 * so a watermelon is literally green outside and red inside.
 */
export default function WatermelonPill({ claimed, evidence, gap }: Props) {
  const label = gap >= 2 ? 'Severe watermelon' : gap === 1 ? 'Watermelon' : gap < 0 ? 'Pessimistic' : 'Backed';
  const tone = gap >= 2 ? t.danger : gap === 1 ? t.warning : gap < 0 ? t.info : t.success;
  return (
    <span
      title={`Claimed ${STATUS_LABEL[claimed] ?? claimed} · Evidence ${STATUS_LABEL[evidence] ?? evidence}`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13, color: tone.text, whiteSpace: 'nowrap' }}
    >
      <span
        aria-hidden
        style={{
          display: 'inline-block',
          width: 22,
          height: 22,
          borderRadius: '50%',
          border: `5px solid ${COLOR[claimed] ?? t.success.border}`,
          boxShadow: `0 0 0 1px ${t.surface} inset`,
          background: COLOR[evidence] ?? t.danger.border,
          flexShrink: 0,
        }}
      />
      {label}
    </span>
  );
}

import React from 'react';
import { StatusLozenge } from '../ui/kit';

interface Props {
  status: string;
  size?: 'sm' | 'md';
}

/** Goal status (On track / At risk / Off track) as an Atlassian-style lozenge. */
export default function StatusBadge({ status, size = 'sm' }: Props) {
  return (
    <span style={{ display: 'inline-flex', transform: size === 'md' ? 'scale(1.15)' : undefined, transformOrigin: 'left center' }}>
      <StatusLozenge status={status} />
    </span>
  );
}

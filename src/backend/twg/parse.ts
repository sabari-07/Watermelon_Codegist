import { StatusLevel } from '../evidence/types';

export function parseGoalAriFromUrl(input: string): string | null {
  // Accepts: full ARI, Atlassian Goals URL, goal key
  if (input.startsWith('ari:cloud:')) return input;

  // https://team.atlassian.com/goals/SITE_ID/GOAL_ARI or similar
  const urlMatch = input.match(/goals\/([^/]+)\/([^/?]+)/);
  if (urlMatch) {
    const potentialAri = decodeURIComponent(urlMatch[2]);
    if (potentialAri.includes(':')) return potentialAri;
  }

  // Some URLs embed the ARI as a query param
  try {
    const url = new URL(input);
    const ariParam = url.searchParams.get('id') ?? url.searchParams.get('goalId');
    if (ariParam) return ariParam;
  } catch {
    // not a valid URL
  }

  return null;
}

export function normalizeGoalRef(input: string): { type: 'ari' | 'name'; value: string } {
  const ari = parseGoalAriFromUrl(input);
  if (ari) return { type: 'ari', value: ari };
  return { type: 'name', value: input.trim() };
}

/** Goal key from a Goals URL (".../goal/BQKCMEJI-1") or a bare key ("ONB-1"). */
export function extractGoalKey(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/\/goals?\/([A-Za-z][A-Za-z0-9]*-\d+)(?:[/?#]|$)/);
  if (fromUrl) return fromUrl[1].toUpperCase();
  if (/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(trimmed)) return trimmed.toUpperCase();
  return null;
}

/**
 * Finds a goal the user can see from whatever they typed or pasted: an ARI, a
 * Goals URL, a goal key, or part of the name. Exact matches win over name search.
 */
export function findGoal<G extends { ari: string; key?: string; name: string }>(input: string, goals: G[]): G | null {
  const trimmed = input?.trim();
  if (!trimmed) return null;

  const ari = parseGoalAriFromUrl(trimmed);
  if (ari) return goals.find((g) => g.ari === ari) ?? null;

  const key = extractGoalKey(trimmed);
  if (key) {
    const byKey = goals.find((g) => g.key?.toUpperCase() === key);
    if (byKey) return byKey;
  }

  const lower = trimmed.toLowerCase();
  return goals.find((g) => g.name.toLowerCase() === lower)
    ?? goals.find((g) => g.name.toLowerCase().includes(lower))
    ?? null;
}

export function statusLabel(status: StatusLevel): string {
  if (status === 'ON_TRACK') return 'On track';
  if (status === 'AT_RISK') return 'At risk';
  return 'Off track';
}

export function gapLabel(gap: number): string {
  if (gap === 0) return 'Backed by the work';
  if (gap > 0) return gap === 1 ? 'Watermelon' : 'Severe watermelon';
  return 'Pessimistic claim';
}

export function confidenceLabel(confidence: 'HIGH' | 'MEDIUM' | 'LOW'): string {
  if (confidence === 'HIGH') return 'High confidence';
  if (confidence === 'MEDIUM') return 'Medium confidence';
  return 'Low confidence — fewer than 5 linked items';
}

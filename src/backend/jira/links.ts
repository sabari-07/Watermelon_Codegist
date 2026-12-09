import { route } from '@forge/api';
import { jira, JiraAuth } from './request';
import { IssueLink } from '../evidence/types';

export async function fetchIssueLinks(issueKey: string, auth: JiraAuth = 'user'): Promise<IssueLink[]> {
  const response = await jira(auth).requestJira(route`/rest/api/3/issue/${issueKey}?fields=issuelinks`, {
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch links for ${issueKey}: ${response.status}`);
  }

  const data = await response.json() as any;
  const rawLinks: any[] = data.fields?.issuelinks ?? [];
  const result: IssueLink[] = [];

  for (const link of rawLinks) {
    if (link.inwardIssue) {
      result.push({
        type: link.type.inward,
        direction: 'inward',
        linkedIssueKey: link.inwardIssue.key,
      });
    }
    if (link.outwardIssue) {
      result.push({
        type: link.type.outward,
        direction: 'outward',
        linkedIssueKey: link.outwardIssue.key,
      });
    }
  }

  return result;
}

export async function fetchLinksForIssues(issueKeys: string[], auth: JiraAuth = 'user'): Promise<Map<string, IssueLink[]>> {
  const map = new Map<string, IssueLink[]>();
  if (issueKeys.length === 0) return map;

  const results = await Promise.all(
    issueKeys.map(async (key) => {
      // Missing issues were already skipped by the changelog fetch.
      const links = await fetchIssueLinks(key, auth).catch((err: Error) => {
        if (/: 40[34]$/.test(err.message)) return [];
        throw err;
      });
      return { key, links };
    })
  );

  for (const { key, links } of results) {
    map.set(key, links);
  }
  return map;
}

/**
 * Creates "fromKey <outward phrase> toKey", e.g. addIssueLink(A, B, 'Blocks')
 * makes A block B (B "is blocked by" A).
 *
 * `linkType` is the link type *name* ("Blocks", "Relates"), not its inward or
 * outward phrase. Jira's POST body is counter-intuitive: the issue sent as
 * `inwardIssue` gets the outward phrase. Checked on 6 Dec 2026: inwardIssue
 * SCRUM-3 + outwardIssue SCRUM-1 with type Blocks gave "SCRUM-3 blocks SCRUM-1".
 */
export async function addIssueLink(
  fromKey: string,
  toKey: string,
  linkType: string
): Promise<void> {
  const response = await jira('user').requestJira(route`/rest/api/3/issueLink`, {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: { name: linkType },
      inwardIssue: { key: fromKey },
      outwardIssue: { key: toKey },
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to link ${fromKey} → ${toKey}: ${response.status}`);
  }
}

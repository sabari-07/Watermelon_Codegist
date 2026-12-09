import { route } from '@forge/api';
import { jira, JiraAuth } from './request';
import { getFieldIds, issueFieldList, readFlagged, readStoryPoints } from './fields';
import { ChangelogEntry, IssueWithChangelog, JiraIssue } from '../evidence/types';

export async function fetchIssueWithChangelog(issueKey: string, auth: JiraAuth = 'user'): Promise<IssueWithChangelog> {
  const ids = await getFieldIds(auth);
  const fieldParam = issueFieldList(ids).join(',');
  const response = await jira(auth).requestJira(route`/rest/api/3/issue/${issueKey}?expand=changelog&fields=${fieldParam}`, {
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch issue ${issueKey}: ${response.status}`);
  }

  const data = await response.json() as any;
  const fields = data.fields;

  const issue: JiraIssue = {
    key: data.key,
    id: data.id,
    summary: fields.summary,
    status: {
      name: fields.status.name,
      category: mapStatusCategory(fields.status.statusCategory.key),
    },
    issuetype: fields.issuetype.name,
    priority: fields.priority?.name ?? 'Medium',
    dueDate: fields.duedate ?? undefined,
    storyPoints: readStoryPoints(fields, ids),
    assignee: fields.assignee?.accountId,
    flagged: readFlagged(fields, ids),
    created: fields.created,
    updated: fields.updated,
    epicKey: fields.parent?.key,
  };

  const changelog: ChangelogEntry[] = (data.changelog?.histories ?? []).map((h: any) => ({
    created: h.created,
    author: h.author?.accountId ?? '',
    items: h.items.map((i: any) => ({
      field: i.field,
      fieldtype: i.fieldtype,
      from: i.from,
      fromString: i.fromString,
      to: i.to,
      toString: i.toString,
    })),
  })).sort((a: ChangelogEntry, b: ChangelogEntry) => new Date(a.created).getTime() - new Date(b.created).getTime());

  return { issue, changelog };
}

export async function fetchIssuesWithChangelogs(issueKeys: string[], auth: JiraAuth = 'user'): Promise<IssueWithChangelog[]> {
  if (issueKeys.length === 0) return [];
  // A linked issue can be deleted (or hidden) after it was linked. Skip it
  // rather than failing the whole evaluation; other errors still throw.
  const results = await Promise.all(
    issueKeys.map((key) =>
      fetchIssueWithChangelog(key, auth).catch((err: Error) => {
        if (/: 40[34]$/.test(err.message)) {
          console.warn(`skipping ${key}: ${err.message}`);
          return null;
        }
        throw err;
      })
    )
  );
  return results.filter((r): r is IssueWithChangelog => r !== null);
}

// Returns the status category of an issue reconstructed at a given ISO timestamp
export function issueStatusAtDate(
  changelog: ChangelogEntry[],
  asOf: string
): 'TODO' | 'IN_PROGRESS' | 'DONE' | null {
  const asOfDate = new Date(asOf);
  let lastCategory: 'TODO' | 'IN_PROGRESS' | 'DONE' | null = null;

  for (const entry of changelog) {
    if (new Date(entry.created) > asOfDate) break;
    for (const item of entry.items) {
      if (item.field.toLowerCase() === 'status') {
        const cat = item.toString ? guessStatusCategory(item.toString) : null;
        if (cat) lastCategory = cat;
      }
    }
  }
  return lastCategory;
}

export function lastStatusChangeDate(changelog: ChangelogEntry[], asOf: string): string | null {
  const asOfDate = new Date(asOf);
  let last: string | null = null;
  for (const entry of changelog) {
    if (new Date(entry.created) > asOfDate) break;
    if (entry.items.some((i) => i.field.toLowerCase() === 'status')) {
      last = entry.created;
    }
  }
  return last;
}

export function issueDueDateAtDate(changelog: ChangelogEntry[], asOf: string): string | null {
  const asOfDate = new Date(asOf);
  let last: string | null = null;
  for (const entry of changelog) {
    if (new Date(entry.created) > asOfDate) break;
    for (const item of entry.items) {
      if (item.field.toLowerCase() === 'duedate') {
        last = item.toString ?? null;
      }
    }
  }
  return last;
}

function mapStatusCategory(key: string): 'TODO' | 'IN_PROGRESS' | 'DONE' {
  if (key === 'done') return 'DONE';
  if (key === 'indeterminate') return 'IN_PROGRESS';
  return 'TODO';
}

function guessStatusCategory(statusName: string): 'TODO' | 'IN_PROGRESS' | 'DONE' | null {
  const lower = statusName.toLowerCase();
  if (['done', 'closed', 'resolved', 'complete', 'completed'].some((s) => lower.includes(s))) return 'DONE';
  if (['in progress', 'in review', 'review', 'testing', 'doing', 'started'].some((s) => lower.includes(s))) return 'IN_PROGRESS';
  if (['to do', 'todo', 'open', 'backlog', 'new', 'ready'].some((s) => lower.includes(s))) return 'TODO';
  return null;
}

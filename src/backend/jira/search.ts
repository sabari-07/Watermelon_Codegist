import { route } from '@forge/api';
import { jira, JiraAuth } from './request';
import { createScreenFields, editScreenFields, getFieldIds, issueFieldList, JiraFieldIds, readFlagged, readStoryPoints } from './fields';
import { JiraIssue } from '../evidence/types';
import { isIssueKey, jqlQuote } from './validate';

/** Drops anything that isn't an issue key before it reaches JQL. */
function safeKeys(keys: string[]): string[] {
  const ok = keys.filter(isIssueKey);
  if (ok.length !== keys.length) console.warn(`jql: dropped ${keys.length - ok.length} invalid issue key(s)`);
  return ok;
}

// Jira's paged JQL endpoint caps a page at 100 (5000 for id-only searches).
const JQL_PAGE_SIZE = 100;

export async function searchIssuesByKeys(keys: string[], auth: JiraAuth = 'user'): Promise<JiraIssue[]> {
  const valid = safeKeys(keys);
  if (valid.length === 0) return [];

  const jql = `issueKey in (${valid.map(jqlQuote).join(',')})`;
  return jqlSearch(jql, valid.length, auth);
}

export async function searchEpicChildren(epicKey: string, auth: JiraAuth = 'user'): Promise<JiraIssue[]> {
  // `parent` covers both company- and team-managed projects; "Epic Link" is deprecated.
  if (!isIssueKey(epicKey)) return [];
  const jql = `parent = ${jqlQuote(epicKey)}`;
  return jqlSearch(jql, 200, auth);
}

export async function searchIssuesByProject(projectKey: string, maxResults = 200, auth: JiraAuth = 'user'): Promise<JiraIssue[]> {
  const jql = `project = ${jqlQuote(projectKey)} ORDER BY created ASC`;
  return jqlSearch(jql, maxResults, auth);
}

/**
 * Linked keys plus every child of those keys (stories under a linked epic).
 * Goals link epics, but the evidence (scope, reopened, blocked, flagged work)
 * lives on their children.
 */
export async function expandWithChildren(keys: string[], auth: JiraAuth = 'user', maxChildren = 500): Promise<string[]> {
  const valid = safeKeys(keys);
  if (valid.length === 0) return [];
  const jql = `parent in (${valid.map(jqlQuote).join(',')})`;
  const children = await jqlSearch(jql, maxChildren, auth);
  return [...new Set([...valid, ...children.map((c) => c.key)])];
}

/**
 * Every work item the user can see that is linked to a goal through Jira's
 * native Goals field, grouped by goal ARI. Site-wide (not limited to recent
 * epics). Returns null when the site has no Goals field.
 */
export async function searchGoalFieldLinks(maxItems = 1000, auth: JiraAuth = 'user'): Promise<Map<string, string[]> | null> {
  const ids = await getFieldIds(auth);
  if (!ids.goals) return null;
  const cf = ids.goals.replace('customfield_', '');

  const byGoal = new Map<string, string[]>();
  let nextPageToken: string | undefined;
  let seen = 0;
  do {
    const response = await jira(auth).requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jql: `cf[${cf}] is not EMPTY ORDER BY updated DESC`,
        maxResults: Math.min(JQL_PAGE_SIZE, maxItems - seen),
        fields: [ids.goals],
        ...(nextPageToken ? { nextPageToken } : {}),
      }),
    });
    if (!response.ok) {
      throw new Error(`Goals field search failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    }
    const data = await response.json() as any;
    for (const raw of data.issues ?? []) {
      seen++;
      for (const g of raw.fields?.[ids.goals] ?? []) {
        const goalAri = typeof g === 'string' ? g : g?.id;
        if (!goalAri) continue;
        byGoal.set(goalAri, [...(byGoal.get(goalAri) ?? []), raw.key]);
      }
    }
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && seen < maxItems);
  return byGoal;
}

/**
 * Projects where the user can create issues and that have Epic and Story
 * types, i.e. where "Load demo data" can work. Used for the Setup dropdown.
 */
export async function listDemoProjects(): Promise<Array<{ key: string; name: string; hasDueDate: boolean }>> {
  const response = await jira('user').requestJira(
    route`/rest/api/3/project/search?action=create&expand=issueTypes&maxResults=100&orderBy=name`,
    { headers: { 'Accept': 'application/json' } }
  );
  if (!response.ok) throw new Error(`Project search failed (${response.status})`);
  const data = await response.json() as any;
  const candidates = (data.values ?? [])
    .filter((p: any) => {
      const types = new Set((p.issueTypes ?? []).map((it: any) => String(it.name).toLowerCase()));
      return types.has('epic') && types.has('story');
    })
    .slice(0, 20)
    .map((p: any) => ({ key: p.key as string, name: p.name as string }));

  // The slipped-date signal needs Due date on the Epic screen; check each candidate.
  const withDueDate = await Promise.all(
    candidates.map(async (p: { key: string; name: string }) => {
      try {
        return { ...p, hasDueDate: !!(await createScreenFields(p.key, 'Epic'))?.fields.has('duedate') };
      } catch {
        return { ...p, hasDueDate: false };
      }
    })
  );
  return withDueDate.sort((a, b) => Number(b.hasDueDate) - Number(a.hasDueDate) || a.name.localeCompare(b.name));
}

/** Recently updated epics the user can see. Candidates for goal-link discovery. */
export async function searchRecentEpics(maxResults = 25, auth: JiraAuth = 'user'): Promise<JiraIssue[]> {
  return jqlSearch('issuetype = Epic ORDER BY updated DESC', maxResults, auth);
}

/**
 * Runs JQL through POST /rest/api/3/search/jql (the old /rest/api/3/search
 * returns 410 Gone). Pages with nextPageToken until `maxResults` are collected.
 */
export async function jqlSearch(jql: string, maxResults: number, auth: JiraAuth = 'user'): Promise<JiraIssue[]> {
  const issues: JiraIssue[] = [];
  let nextPageToken: string | undefined;
  const ids = await getFieldIds(auth);

  do {
    const response = await jira(auth).requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jql,
        maxResults: Math.min(JQL_PAGE_SIZE, maxResults - issues.length),
        fields: issueFieldList(ids),
        ...(nextPageToken ? { nextPageToken } : {}),
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`JQL search failed (${response.status}): ${jql} ${body}`);
    }

    const data = await response.json() as any;
    issues.push(...(data.issues ?? []).map((raw: any) => mapJiraIssue(raw, ids)));
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && issues.length < maxResults);

  return issues;
}
export interface CreateIssueInput {
  projectKey: string;
  summary: string;
  issuetype: string;
  description?: string;
  assignee?: string;
  priority?: string;
  dueDate?: string;
  epicKey?: string;
  storyPoints?: number;
}

/**
 * Creates an issue, setting only the optional fields this project's screens
 * allow. Fields missing from the create screen are set by an edit right after
 * creation when the edit screen has them, and otherwise skipped (returned in
 * `skipped`). Sites differ a lot here: the Forge demo site has no Due date on
 * most create screens and keeps story points in a different custom field.
 */
export async function createIssueDetailed(payload: CreateIssueInput): Promise<{ key: string; skipped: string[] }> {
  const screen = await createScreenFields(payload.projectKey, payload.issuetype);
  if (!screen) {
    throw new Error(`Project ${payload.projectKey} has no "${payload.issuetype}" issue type. Use a Jira Software project with Epic, Story and Task types.`);
  }
  const ids = await getFieldIds();
  const pointsField = ids.storyPoints.find((id) => screen.fields.has(id));

  // Optional fields: [field id, value, label for messages]
  const optional: Array<[string, unknown, string]> = [];
  if (payload.description) {
    optional.push(['description', {
      type: 'doc',
      version: 1,
      content: [{ type: 'paragraph', content: [{ type: 'text', text: payload.description }] }],
    }, 'description']);
  }
  if (payload.assignee) optional.push(['assignee', { accountId: payload.assignee }, 'assignee']);
  if (payload.priority) optional.push(['priority', { name: payload.priority }, 'priority']);
  if (payload.dueDate) optional.push(['duedate', payload.dueDate, 'due date']);
  if (payload.epicKey) optional.push(['parent', { key: payload.epicKey }, 'parent']);
  if (payload.storyPoints) optional.push([pointsField ?? ids.storyPoints[0] ?? 'customfield_10016', payload.storyPoints, 'story points']);

  const fields: Record<string, unknown> = {
    project: { key: payload.projectKey },
    summary: payload.summary,
    issuetype: { id: screen.issueTypeId },
  };
  const later: Array<[string, unknown, string]> = [];
  for (const entry of optional) {
    if (screen.fields.has(entry[0])) fields[entry[0]] = entry[1];
    else later.push(entry);
  }

  const response = await jira('user').requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Failed to create ${payload.issuetype} in ${payload.projectKey}: ${response.status} ${err.slice(0, 300)}`);
  }
  const key = ((await response.json()) as any).key as string;

  const skipped: string[] = [];
  if (later.length > 0) {
    const editable = await editScreenFields(key);
    // Story points may be editable under a different candidate field.
    const editFields: Record<string, unknown> = {};
    for (const [id, value, label] of later) {
      const target = label === 'story points' ? ids.storyPoints.find((c) => editable.has(c)) : (editable.has(id) ? id : undefined);
      if (target) editFields[target] = value;
      else skipped.push(label);
    }
    if (Object.keys(editFields).length > 0) {
      try {
        await updateIssueField(key, editFields);
      } catch (err: any) {
        console.warn(`createIssue: ${key} created, but setting ${Object.keys(editFields).join(', ')} failed: ${err?.message}`);
        skipped.push(...Object.keys(editFields));
      }
    }
  }
  if (skipped.length) console.warn(`createIssue: ${key} created without ${skipped.join(', ')} (not on this project's screens)`);
  return { key, skipped };
}

export async function createIssue(payload: CreateIssueInput): Promise<string> {
  return (await createIssueDetailed(payload)).key;
}

export async function updateIssueField(issueKey: string, fields: Record<string, unknown>): Promise<void> {
  const response = await jira('user').requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });

  if (!response.ok) {
    throw new Error(`Failed to update issue ${issueKey}: ${response.status} ${(await response.text()).slice(0, 300)}`);
  }
}

export async function transitionIssue(issueKey: string, transitionName: string): Promise<void> {
  const listResp = await jira('user').requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
    headers: { 'Accept': 'application/json' },
  });
  if (!listResp.ok) throw new Error(`Cannot list transitions for ${issueKey}`);
  const { transitions } = await listResp.json() as any;

  const transition = transitions.find((t: any) =>
    t.name.toLowerCase().includes(transitionName.toLowerCase())
  );
  if (!transition) throw new Error(`Transition "${transitionName}" not found for ${issueKey}`);

  // Jira can answer 500 when transitions in one project overlap, and 429 under
  // load. Both are transient, so retry with a short backoff.
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; ; attempt++) {
    const doResp = await jira('user').requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ transition: { id: transition.id } }),
    });
    if (doResp.ok) return;
    const transient = doResp.status >= 500 || doResp.status === 429;
    if (!transient || attempt >= MAX_ATTEMPTS) {
      throw new Error(`Failed to transition ${issueKey} to "${transition.name}": ${doResp.status} ${(await doResp.text()).slice(0, 200)}`);
    }
    await new Promise((r) => setTimeout(r, 400 * attempt));
  }
}

export async function getCurrentUser(): Promise<{ accountId: string; displayName: string }> {
  const response = await jira('user').requestJira(route`/rest/api/3/myself`, {
    headers: { 'Accept': 'application/json' },
  });
  if (!response.ok) {
    const body = await response.text();
    console.error('myself failed', response.status, body);
    throw new Error(`Failed to fetch current user: ${response.status} ${body}`);
  }
  return response.json() as Promise<{ accountId: string; displayName: string }>;
}

function mapJiraIssue(raw: any, ids: JiraFieldIds): JiraIssue {
  const fields = raw.fields;
  return {
    key: raw.key,
    id: raw.id,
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
}

function mapStatusCategory(key: string): 'TODO' | 'IN_PROGRESS' | 'DONE' {
  if (key === 'done') return 'DONE';
  if (key === 'indeterminate') return 'IN_PROGRESS';
  return 'TODO';
}

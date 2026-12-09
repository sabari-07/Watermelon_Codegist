import { route } from '@forge/api';
import { jira, JiraAuth, siteCacheKey } from './request';

/**
 * Field IDs that differ between Jira sites. Story points live in
 * "Story point estimate" (team-managed, customfield_10016 on most sites) or a
 * "Story Points" custom field (company-managed, e.g. customfield_10031), and
 * screens decide which fields an issue type can set at all. Hard-coding IDs
 * made demo seeding fail on the Forge demo site (8 Dec).
 */
export interface JiraFieldIds {
  /** Candidate story-point fields, best first. Reading takes the first non-null. */
  storyPoints: string[];
  /** The "Flagged" checkbox field, if the site has one. */
  flagged: string | null;
  /** Jira's native "Goals" field (links work items to Atlassian Goals), if present. */
  goals: string | null;
}

const fieldCache = new Map<string, JiraFieldIds>();

export async function getFieldIds(auth: JiraAuth = 'user'): Promise<JiraFieldIds> {
  const cached = fieldCache.get(siteCacheKey());
  if (cached) return cached;
  const resp = await jira(auth).requestJira(route`/rest/api/3/field`, { headers: { Accept: 'application/json' } });
  if (!resp.ok) {
    // Fall back to Jira Cloud's usual defaults.
    return { storyPoints: ['customfield_10016'], flagged: 'customfield_10021', goals: null };
  }
  const fields = (await resp.json()) as Array<{ id: string; name: string; schema?: { custom?: string } }>;
  const byName = (re: RegExp) => fields.filter((f) => re.test(f.name)).map((f) => f.id);

  const storyPoints = [
    ...fields.filter((f) => f.schema?.custom === 'com.pyxis.greenhopper.jira:jsw-story-points').map((f) => f.id),
    ...byName(/^story points?$/i),
    ...byName(/^story point estimate$/i),
  ];
  const ids: JiraFieldIds = {
    storyPoints: [...new Set(storyPoints)],
    flagged: byName(/^flagged$/i)[0] ?? null,
    goals: fields.find((f) => f.schema?.custom === 'com.atlassian.jira.plugin.system.customfieldtypes:goals')?.id ?? null,
  };
  fieldCache.set(siteCacheKey(), ids);
  return ids;
}

/** Story points from a raw issue's fields, trying each candidate field. */
export function readStoryPoints(fields: Record<string, any>, ids: JiraFieldIds): number | undefined {
  for (const id of ids.storyPoints) {
    const v = fields?.[id];
    if (typeof v === 'number') return v;
  }
  return undefined;
}

/** True when the raw issue's Flagged field has a value. */
export function readFlagged(fields: Record<string, any>, ids: JiraFieldIds): boolean {
  return !!(ids.flagged && fields?.[ids.flagged]?.length);
}

/** Field IDs to request when reading issues. */
export function issueFieldList(ids: JiraFieldIds): string[] {
  return [
    'summary', 'status', 'issuetype', 'priority', 'duedate', 'assignee', 'created', 'updated', 'parent',
    ...ids.storyPoints,
    ...(ids.flagged ? [ids.flagged] : []),
  ];
}

const screenCache = new Map<string, Set<string>>();

/**
 * Field IDs on the create screen for a project and issue type, or null if the
 * issue type doesn't exist in that project.
 */
export async function createScreenFields(projectKey: string, issueTypeName: string): Promise<{ issueTypeId: string; fields: Set<string> } | null> {
  const types = await jira('user').requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`, {
    headers: { Accept: 'application/json' },
  });
  if (!types.ok) throw new Error(`Cannot read issue types for project ${projectKey}: ${types.status}`);
  const list = (((await types.json()) as any).issueTypes ?? []) as Array<{ id: string; name: string }>;
  const type = list.find((t) => t.name.toLowerCase() === issueTypeName.toLowerCase());
  if (!type) return null;

  const cacheKey = `${siteCacheKey()}/${projectKey}/${type.id}`;
  let fields = screenCache.get(cacheKey);
  if (!fields) {
    const meta = await jira('user').requestJira(
      route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes/${type.id}?maxResults=200`,
      { headers: { Accept: 'application/json' } }
    );
    if (!meta.ok) throw new Error(`Cannot read create fields for ${projectKey} ${issueTypeName}: ${meta.status}`);
    fields = new Set((((await meta.json()) as any).fields ?? []).map((f: any) => f.fieldId as string));
    screenCache.set(cacheKey, fields);
  }
  return { issueTypeId: type.id, fields };
}

/** Field IDs that can be edited on an existing issue. */
export async function editScreenFields(issueKey: string): Promise<Set<string>> {
  const resp = await jira('user').requestJira(route`/rest/api/3/issue/${issueKey}/editmeta`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return new Set();
  return new Set(Object.keys((((await resp.json()) as any).fields ?? {})));
}

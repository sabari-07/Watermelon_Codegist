import { route } from '@forge/api';
import { jira } from '../jira/request';

/**
 * Returns true if the *current user* has Browse Projects permission on the
 * project. Runs as the user, so call it from resolvers and Rovo actions.
 *
 * Queue consumers have no user context and the app can't check another
 * user's permissions without being a Jira admin, so resolvers run this check
 * before queueing and pass the approved projects in the job payload
 * (EvidenceJobPayload.authorizedProjects).
 */
export async function canBrowseProject(projectKey: string): Promise<boolean> {
  if (!projectKey) return false;
  const response = await jira('user').requestJira(
    route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=BROWSE_PROJECTS`,
    { headers: { 'Accept': 'application/json' } }
  );
  if (!response.ok) return false;
  const data = await response.json() as any;
  return !!data?.permissions?.BROWSE_PROJECTS?.havePermission;
}

/** Throws if the current user cannot browse the project. */
export async function assertCanBrowseProject(projectKey: string): Promise<void> {
  const allowed = await canBrowseProject(projectKey);
  if (!allowed) {
    throw new Error(`PERMISSION_DENIED: You do not have Browse access to project ${projectKey}.`);
  }
}

/** The subset of `projectKeys` the current user can browse. */
export async function browsableProjects(projectKeys: string[]): Promise<string[]> {
  const unique = [...new Set(projectKeys.filter(Boolean))];
  const allowed = await Promise.all(unique.map((k) => canBrowseProject(k)));
  return unique.filter((_, i) => allowed[i]);
}

/**
 * Extracts a Jira project key from an issue key (e.g. "WM-123" -> "WM").
 */
export function projectKeyFromIssueKey(issueKey: string): string {
  return issueKey.split('-')[0];
}

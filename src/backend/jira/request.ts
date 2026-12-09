import { asApp, asUser, getAppContext } from '@forge/api';

/**
 * Who a Jira REST call runs as.
 * - 'user': resolvers and Rovo actions (a user is present).
 * - 'app': queue consumers, which have no user context. Callers must run an
 *   explicit authorization check (see auth/canBrowseProject) before using it.
 *
 * Never use the top-level `requestJira` export from @forge/api: it sends no
 * Authorization header at all.
 */
export type JiraAuth = 'user' | 'app';

export function jira(auth: JiraAuth = 'user') {
  return auth === 'app' ? asApp() : asUser();
}

/**
 * Key for module-level caches. A warm function instance can serve several
 * installations (sites), so anything site-specific must be cached per site.
 */
export function siteCacheKey(): string {
  try {
    return String(getAppContext().installationAri ?? 'default');
  } catch {
    return 'default';
  }
}

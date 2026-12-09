// Input checks for values that reach JQL or REST paths. Anything typed in the
// browser or produced by a Rovo model is untrusted.

const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,49}-[1-9][0-9]{0,9}$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,49}$/;

export function isIssueKey(value: unknown): value is string {
  return typeof value === 'string' && ISSUE_KEY.test(value);
}

/** Upper-cases and checks issue keys; throws on the first invalid one. */
export function normalizeIssueKeys(values: unknown[]): string[] {
  return values.map((v) => {
    const key = typeof v === 'string' ? v.trim().toUpperCase() : '';
    if (!isIssueKey(key)) throw new Error(`Not a Jira issue key: "${String(v).slice(0, 40)}". Use keys like ABC-123.`);
    return key;
  });
}

export function normalizeProjectKey(value: unknown): string {
  const key = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!PROJECT_KEY.test(key)) throw new Error(`Not a Jira project key: "${String(value).slice(0, 40)}". Use a key like ABC.`);
  return key;
}

/** Quotes a value for JQL. Keys are validated first, so this is a second line of defense. */
export function jqlQuote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

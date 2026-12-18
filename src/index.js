import api, { route } from "@forge/api";
import { adfToText, buildTrail } from "./trail.js";

// Forge action handlers for the Decision Trail Rovo agent.
// Reads run as the app; verify scopes against the live site on first deploy.

async function searchJira(query) {
  const jql = `text ~ "${query.replace(/"/g, '\\"')}" ORDER BY updated DESC`;
  const res = await api.asApp().requestJira(route`/rest/api/3/search/jql`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ jql, maxResults: 20, fields: ["summary", "description", "updated", "comment"] }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.issues ?? []).map((issue) => ({
    source: "jira",
    title: `${issue.key}: ${issue.fields?.summary ?? ""}`,
    body: [
      adfToText(issue.fields?.description),
      ...((issue.fields?.comment?.comments ?? []).map((c) => adfToText(c.body))),
    ].join("\n"),
    updated: issue.fields?.updated,
    url: issue.self ? issue.self.replace(/\/rest\/api\/3\/issue\/.*$/, `/browse/${issue.key}`) : undefined,
  }));
}

async function searchConfluence(query) {
  const cql = `type=page AND text ~ "${query.replace(/"/g, '\\"')}" ORDER BY lastModified DESC`;
  const res = await api.asApp().requestConfluence(
    route`/wiki/rest/api/content/search?cql=${cql}&limit=20&expand=body.storage,version`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results ?? []).map((page) => ({
    source: "confluence",
    title: page.title ?? "",
    body: String(page.body?.storage?.value ?? "").replace(/<[^>]+>/g, " "),
    updated: page.version?.when,
    url: page._links?.webui ? `${page._links.base ?? ""}${page._links.webui}` : undefined,
  }));
}

export async function findDecisionEvidence(payload) {
  const query = String(payload?.query ?? "").trim();
  if (!query) return "Give me a topic, feature name, or issue key and I will trace why it was decided.";
  const [jira, confluence] = await Promise.allSettled([searchJira(query), searchConfluence(query)]);
  const items = [
    ...(jira.status === "fulfilled" ? jira.value : []),
    ...(confluence.status === "fulfilled" ? confluence.value : []),
  ];
  return buildTrail(query, items);
}

async function fetchIssue(issueKey) {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,updated,comment`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) return null;
  const issue = await res.json();
  return {
    source: "jira",
    title: `${issue.key}: ${issue.fields?.summary ?? ""}`,
    body: [
      adfToText(issue.fields?.description),
      ...((issue.fields?.comment?.comments ?? []).map((c) => adfToText(c.body))),
    ].join("\n"),
    updated: issue.fields?.updated,
    url: issue.self ? issue.self.replace(/\/rest\/api\/3\/issue\/.*$/, `/browse/${issue.key}`) : undefined,
  };
}

export async function explainIssueDecision(payload) {
  const issueKey = String(payload?.issueKey ?? "").trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]+-\d+$/.test(issueKey)) return "That does not look like a Jira issue key (for example: PAY-142).";
  // Fetch the issue directly: a JQL text search for the key string is not
  // guaranteed to hit. Confluence pages mentioning the key still add context.
  const [issue, confluence] = await Promise.allSettled([fetchIssue(issueKey), searchConfluence(issueKey)]);
  const items = [
    ...(issue.status === "fulfilled" && issue.value ? [issue.value] : []),
    ...(confluence.status === "fulfilled" ? confluence.value : []),
  ];
  if (items.length === 0) return findDecisionEvidence({ query: issueKey });
  return buildTrail(issueKey, items);
}

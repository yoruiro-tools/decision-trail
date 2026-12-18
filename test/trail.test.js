import { test } from "node:test";
import assert from "node:assert/strict";
import { adfToText, buildTrail, rankEvidence } from "../src/trail.js";

const items = [
  { source: "jira", title: "PAY-142: retry policy", body: "We decided on 3 retries because the gateway times out. Rejected infinite retry: risk of duplicate charges.", url: "https://example.atlassian.net/browse/PAY-142", updated: "2026-12-01" },
  { source: "confluence", title: "Payments decision log", body: "Retry policy decision: approved 3 retries with backoff instead of a queue.", url: "https://example.atlassian.net/wiki/x", updated: "2026-11-20" },
  { source: "jira", title: "PAY-200: unrelated", body: "Lunch menu for Friday.", updated: "2026-12-10" },
];

test("decision evidence outranks unrelated items", () => {
  const ranked = rankEvidence(items, "retry policy");
  assert.equal(ranked[0].title.includes("PAY-142"), true);
  assert.equal(ranked.some((i) => i.title.includes("PAY-200")), false);
});

test("trail cites sources and admits thin evidence", () => {
  const trail = buildTrail("retry policy", items);
  assert.match(trail, /browse\/PAY-142/);
  assert.match(buildTrail("nonexistent topic xyz", []), /No decision evidence/);
});

test("adf text extraction", () => {
  const adf = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "決定: 3回まで" }] }] };
  assert.match(adfToText(adf), /決定/);
});

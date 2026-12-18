// Decision Trail core logic. Pure functions only: no Forge imports here,
// so this file is unit-testable locally before an Atlassian site exists.

const DECISION_PATTERNS = [
  { kind: "decision", weight: 5, re: /\b(decided|decision|we chose|agreed|approved|final call)\b/i },
  { kind: "decision", weight: 5, re: /(決定|決めた|合意|承認|採用する|方針)/ },
  { kind: "rationale", weight: 3, re: /\b(because|reason|trade-?off|instead of|rather than|so that)\b/i },
  { kind: "rationale", weight: 3, re: /(理由|なぜなら|代わりに|ため|トレードオフ)/ },
  { kind: "rejection", weight: 4, re: /\b(rejected|ruled out|dropped|won't do|not doing)\b/i },
  { kind: "rejection", weight: 4, re: /(見送り|却下|やらない|不採用)/ },
  { kind: "risk", weight: 2, re: /\b(risk|blocker|deadline|must|constraint)\b/i },
  { kind: "risk", weight: 2, re: /(リスク|締切|必須|制約|詰まり)/ },
];

export function tokenize(text) {
  return [...new Set(String(text ?? "").toLowerCase().match(/[a-z0-9][a-z0-9_-]{1,}|[぀-ヿ㐀-鿿]{2,}/g) ?? [])];
}

export function adfToText(node) {
  if (!node || typeof node !== "object") return "";
  if (node.type === "text") return node.text ?? "";
  const parts = (node.content ?? []).map(adfToText);
  const joined = parts.join(node.type === "paragraph" || node.type === "heading" ? "" : " ");
  return ["paragraph", "heading", "listItem"].includes(node.type) ? `${joined}\n` : joined;
}

export function scoreEvidence(item, queryTokens) {
  const haystack = `${item.title ?? ""}\n${item.body ?? ""}`.toLowerCase();
  let score = 0;
  const signals = [];
  for (const token of queryTokens) {
    if (haystack.includes(token)) score += (item.title ?? "").toLowerCase().includes(token) ? 4 : 1;
  }
  for (const { kind, weight, re } of DECISION_PATTERNS) {
    if (re.test(haystack)) {
      score += weight;
      if (!signals.includes(kind)) signals.push(kind);
    }
  }
  if (item.source === "confluence") score += 1; // pages usually hold the durable rationale
  return { ...item, score, signals };
}

export function rankEvidence(items, query, limit = 8) {
  const tokens = tokenize(query);
  return items
    .map((item) => scoreEvidence(item, tokens))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || String(b.updated ?? "").localeCompare(String(a.updated ?? "")))
    .slice(0, limit);
}

export function excerpt(body, query, max = 280) {
  const text = String(body ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const lower = text.toLowerCase();
  const hit = tokenize(query).map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(0, hit - 60);
  return `${start > 0 ? "…" : ""}${text.slice(start, start + max)}…`;
}

export function buildTrail(query, items) {
  const ranked = rankEvidence(items, query);
  if (!ranked.length) {
    return `No decision evidence found for "${query}". Try the issue key, a feature name, or a word from the original discussion.`;
  }
  const lines = [`Decision trail for: ${query}`, ""];
  ranked.forEach((item, i) => {
    lines.push(`${i + 1}. [${item.source}] ${item.title} (score ${item.score}; ${item.signals.join(", ") || "match"})`);
    if (item.url) lines.push(`   ${item.url}`);
    const ex = excerpt(item.body, query);
    if (ex) lines.push(`   ${ex}`);
  });
  lines.push("", "Answer only from the evidence above. If the trail is thin or contradictory, say so and name what is missing.");
  return lines.join("\n");
}

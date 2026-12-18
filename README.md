# Decision Trail — Codegeist 2026 entry (in progress)

A Rovo agent on Atlassian Forge that answers "why was this decided?" from
evidence, not vibes: it searches Jira issues + comments and Confluence pages,
ranks decision signals (decided / rationale / rejected / risk), and returns a
cited trail. If the trail is thin, it says so.

Deadline: 2026-12-23 05:00 JST (Dec 22, 12:00 PT). Submission needs a Forge
installation link for judges plus a public YouTube demo under 5 minutes.

## Status (2026-12-16)

- Devpost submission draft, demo seed data, and <5 min demo script are
  written: `SUBMISSION-DRAFT.md` (category: Apps for Software Teams;
  bonus: Best Agents — Rovo). Core tests re-run 2026-12-16: 3/3 pass.
- Remaining blockers are unchanged: Atlassian name-field fix (user, ~1 min)
  → deploy/install → verify → sharing link → record demo → submit.
  Deadline 2026-12-23 05:00 JST.

## Status (2026-12-13)

- Core ranking logic (`src/trail.js`): done, unit-tested locally.
- Forge handlers (`src/index.js`) and `manifest.yml`: drafted from Atlassian's
  Rovo agent docs. Not yet deployed — the Atlassian account signup is blocked
  on the name field (needs the user's one-minute fix), so there is no site,
  no app id, and the Jira/Confluence calls are unverified against a live site.
- Scopes in the manifest (`read:jira-work`, `search:confluence`,
  `read:confluence-content.all`) must be re-checked at first deploy; Forge
  will complain precisely if one is wrong.

## Next steps once the account is unblocked

1. `forge create --template rovo-agent-rovo`, copy `src/` + manifest modules
   over, keep the generated `app.id`.
2. `forge deploy`, `forge install` on the dev site, seed demo data
   (one Jira issue with a decision comment + one Confluence decision log).
3. Verify both actions in Rovo chat; fix scopes/endpoints from real errors.
4. Production deploy, enable Sharing, copy the installation link.
5. Record the <5 min demo, upload public to YouTube, submit on Devpost.

## Run the core tests

```sh
node --test test/
```

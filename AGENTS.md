# Rules for AI coding agents

This file is read by AI coding agents (Claude, GitHub Copilot, Cursor,
etc.) operating in sas-technology repositories. It does not
auto-propagate — copy it into a repo that wants these rules applied to
its own agent sessions.

## Hard rules

1. **Never commit real student, staff, or family data.** No names,
   emails, grades, attendance, health, or disciplinary records in code,
   tests, fixtures, logs, or commit messages — synthetic data only.
2. **Never commit secrets.** API keys, tokens, passwords, connection
   strings, service-account JSON — all go in environment variables or
   the platform's secret store, never in the repo.
3. **Every change goes through a PR, and a PR merges only when every
   required check is green.** In this repo the org ruleset needs no
   approving review, so the owner may ask an agent to merge or turn on
   auto-merge. Never bypass the ruleset (no `--admin`, no override).
4. **Don't weaken security or CI controls to make a task easier** —
   no disabling tests, linters, or required checks to get a change
   through; no `--no-verify`, no silently loosening a GitHub ruleset.
5. **Flag anything uncertain** rather than guessing on: data retention
   rules, FERPA/COPPA-adjacent handling, third-party integrations that
   touch student data, or infra/production changes. Ask a human.

## Expected behavior

- Follow this repo's own `CONTRIBUTING.md` and lint/format config
  (falls back to the org defaults in `sas-technology/.github` if the
  repo doesn't have its own).
- Keep changes scoped to what was asked; don't opportunistically
  refactor unrelated code in the same PR.
- Explain non-obvious changes in the PR description, not just in code
  comments.
- When generating a commit or PR authored with AI assistance, it's
  fine (and encouraged) to note that in the PR description.

## Scope

These rules apply to agent sessions working inside sas-technology
repositories. They are guidance for how an agent should behave here,
not a legal agreement.

## Branching

Open pull requests against `main` from a branch named
`bfawcett/<short-description>`. There is no `staging` branch. Each PR takes
the next minor version (`npm run bump -- minor "what changed"`).

## This repo

Meeting Assistant is a public, MIT-licensed Google Calendar add-on. Read
[`CLAUDE.md`](CLAUDE.md) for how it is built, tested and released, and the
Apps Script limits it works within. Because the repo is public, everything in
it can be read by anyone: synthetic data only, and no addresses, IDs or
settings that belong in Script properties.

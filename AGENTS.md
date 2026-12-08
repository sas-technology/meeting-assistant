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
3. **A human reviews and approves every PR an agent opens or
   materially authors**, even in a private repo. Agents do not
   self-merge and do not bypass branch protection.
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

Open pull requests against `main`. This repo has no `staging` branch: the
owner retired it, so nothing goes through a release branch, and the
organisation's gate lets a pull request into `main` through for that
reason. Versioning is tag-based.

## This repo (the kit)

`components/<name>/` is the registry. A component is `component.json`
(name, description, requires), `files/` (copied verbatim into an app by
the CLI), `README.md` (usage) and `tests/` (run in this repo's CI - a
component without passing tests is not in the registry, enforced by
`tests/registry.test.js`). No two components may ship the same destination
file. The CLI is the Rust program in `cli/` (`saskit`, no third-party
crates): `cargo test` there replays snapshots of what the Node CLI it
replaced printed (`cli/tests/golden`), and `tests/cli.test.js` runs it end
to end. `cli/index.js` is that Node CLI, kept only until `saskit` ships as
a ready-made binary. The kit's `npm test` builds the Rust CLI, so it needs
Rust.

When proposing a component, extract it from a working app (the source of
every seed component is sas-hs-device-management), keep it generic, and
note the origin in the README. Never put real student, staff or family
data in component files or tests.

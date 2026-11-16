<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `npm exec --no -- intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `npm exec --no -- intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

## Project documentation

`docs/` is the project's source of truth (product, rules, architecture, decisions). Start every session with
[docs/INDEX.md](docs/INDEX.md).
- Only `VALIDATED` items (D-xx) are decisions. `PROPOSED` items (P-xx) are not, even though they appear in the
  architecture plan. Check [docs/open-questions.md](docs/open-questions.md) before implementing a phase.
- Never overwrite a decision: follow the update rules in `docs/INDEX.md`.
- Code organization (where each file goes): [docs/architecture/technical-architecture.md §8](docs/architecture/technical-architecture.md#8-organisation-du-code-d-40)
  (D-40). Run `pnpm check` and `pnpm build` after moving or adding files: they enforce the folder rules.
- Current status (2026-11-16): phases 0 (scaffold cleanup, D-33), 1 (auth, workspaces, invitations, D-39), 2
  (domain schema, rights, project middleware, D-49), 3 (projects, members, columns, tags, versions, D-50, D-51) and 4
  (tasks, sub-tasks, comments, history, list view, D-52, D-53), 5 (kanban, D-54, D-55), 6 (release, private and public changelog, D-56, D-57) 7 (contribution grids, project overview, profile, D-58, D-59), 8 (Gantt, D-60, D-61), 9 (demo sandbox, cron, D-62, D-63) and part of 10 (⌘K, shortcuts, WCAG AA
  accessibility, D-64, D-65) are implemented; `main` auto-deploys to Cloudflare (D-35). The rest of phase 10 (e2e
  Playwright, PR previews, C-15) is postponed by the project owner (D-65). Do not start it until the project owner
  explicitly asks for it.

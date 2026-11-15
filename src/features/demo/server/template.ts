// Writes the demo template (P-14 → D-62) that clone_demo_workspace() copies for each visitor. Run by
// `pnpm db:seed-template` locally (Neon `dev` branch) and by the deploy job after the migrations (production).
import { eq, sql } from 'drizzle-orm'

import {
  buildDemoTemplate,
  DEMO_TEMPLATE_VERSION,
  DEMO_TEMPLATE_WORKSPACE_ID,
  DEMO_VISITOR_ID,
} from '#/features/demo/server/template-data'
import { db } from '#/server/db/client'
import {
  comment,
  demoTemplate,
  member,
  organization,
  project,
  projectMember,
  subtask,
  tag,
  task,
  taskEvent,
  taskStatus,
  taskTag,
  user,
  version,
} from '#/server/db/schema'

export type SeedResult =
  | { written: false; version: number }
  | { written: true; version: number; tasks: number; events: number }

// Rewrites the template when the generator version changed (or with force). Sandboxes already cloned are separate
// rows: replacing the template does not touch them. One db.batch, so a clone never sees half a template.
export async function seedDemoTemplate(
  options: { force?: boolean; now?: Date } = {},
): Promise<SeedResult> {
  const [current] = await db.select({ version: demoTemplate.version }).from(demoTemplate)
  if (current?.version === DEMO_TEMPLATE_VERSION && !options.force) {
    return { written: false, version: current.version }
  }

  const t = buildDemoTemplate(options.now ?? new Date())
  await db.batch([
    // Projects first, then the workspace (members, demo_template row): see delete_demo_sandboxes() for why.
    db.delete(project).where(eq(project.workspaceId, DEMO_TEMPLATE_WORKSPACE_ID)),
    db.delete(organization).where(eq(organization.id, DEMO_TEMPLATE_WORKSPACE_ID)),
    // Bots are shared by every sandbox (D-24): kept, only their profile is refreshed.
    db
      .insert(user)
      .values(t.users)
      .onConflictDoUpdate({
        target: user.id,
        set: { name: sql`excluded.name`, email: sql`excluded.email`, isBot: true },
      }),
    db.insert(organization).values(t.workspace),
    db.insert(member).values(t.members),
    db.insert(project).values(t.projects),
    db.insert(projectMember).values(t.projectMembers),
    db.insert(taskStatus).values(t.statuses),
    db.insert(version).values(t.versions),
    db.insert(tag).values(t.tags),
    db.insert(task).values(t.tasks),
    db.insert(taskTag).values(t.taskTags),
    db.insert(subtask).values(t.subtasks),
    db.insert(comment).values(t.comments),
    db.insert(taskEvent).values(t.events),
    db.insert(demoTemplate).values({
      workspaceId: DEMO_TEMPLATE_WORKSPACE_ID,
      visitorId: DEMO_VISITOR_ID,
      version: DEMO_TEMPLATE_VERSION,
      anchoredAt: t.anchor,
    }),
  ])
  return {
    written: true,
    version: DEMO_TEMPLATE_VERSION,
    tasks: t.tasks.length,
    events: t.events.length,
  }
}

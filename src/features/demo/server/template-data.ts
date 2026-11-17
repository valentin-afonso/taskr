// Content of the demo template (D-24, BR-202): a workspace with two projects, 4 bots and the visitor, about 300
// tasks and a year of backdated history. Pure and deterministic: the same anchor gives the same rows, ids included.
// Written by template.ts, copied for each visitor by clone_demo_workspace() (drizzle/0007_demo_functions.sql).
//
// Times are relative to the anchor: history ends the day before it, plans (due dates, target dates) go after it.
// A clone shifts everything by (now - anchor), so a sandbox always looks current.
import { generateNKeysBetween } from 'fractional-indexing'

import { defaultStatuses } from '#/features/statuses/status.rules'
import { addDays, type Day, weekdayOf } from '#/lib/days'
import type {
  comment,
  member,
  organization,
  project,
  projectMember,
  subtask,
  TaskEventPayload,
  tag,
  task,
  taskEvent,
  taskStatus,
  taskTag,
  user,
  version,
} from '#/server/db/schema'

// Bump when the content below changes: `pnpm db:seed-template` rewrites the template only then (or with --force).
export const DEMO_TEMPLATE_VERSION = 2

export const DEMO_TEMPLATE_WORKSPACE_ID = 'demo-template'
export const DEMO_VISITOR_ID = 'demo-visitor'

export type DemoTemplate = {
  anchor: Date
  users: (typeof user.$inferInsert)[]
  workspace: typeof organization.$inferInsert
  members: (typeof member.$inferInsert)[]
  projects: (typeof project.$inferInsert)[]
  projectMembers: (typeof projectMember.$inferInsert)[]
  statuses: (typeof taskStatus.$inferInsert)[]
  versions: (typeof version.$inferInsert)[]
  tags: (typeof tag.$inferInsert)[]
  tasks: (typeof task.$inferInsert & { id: string; number: number })[]
  taskTags: (typeof taskTag.$inferInsert)[]
  subtasks: (typeof subtask.$inferInsert)[]
  comments: (typeof comment.$inferInsert)[]
  events: (typeof taskEvent.$inferInsert)[]
}

// --- People -------------------------------------------------------------------------------------------------

type Person = { id: string; name: string; email: string; role: 'owner' | 'admin' | 'member' }

const visitor: Person = {
  id: DEMO_VISITOR_ID,
  name: 'Demo visitor',
  email: 'visitor@demo-template.taskr.invalid',
  role: 'owner',
}
const maya: Person = {
  id: 'demo-bot-maya',
  name: 'Maya Chen',
  email: 'maya@bots.taskr.invalid',
  role: 'admin',
}
const leo: Person = {
  id: 'demo-bot-leo',
  name: 'Leo Martin',
  email: 'leo@bots.taskr.invalid',
  role: 'member',
}
const sofia: Person = {
  id: 'demo-bot-sofia',
  name: 'Sofia Rossi',
  email: 'sofia@bots.taskr.invalid',
  role: 'member',
}
const noah: Person = {
  id: 'demo-bot-noah',
  name: 'Noah Okafor',
  email: 'noah@bots.taskr.invalid',
  role: 'member',
}
export const DEMO_BOT_IDS = [maya.id, leo.id, sofia.id, noah.id]
const people = [visitor, maya, leo, sofia, noah]

// --- Projects -----------------------------------------------------------------------------------------------

type TaskType = 'feat' | 'fix' | 'perf' | 'chore' | 'style' | 'test'

type ProjectSpec = {
  key: string
  name: string
  description: string
  changelogPublic: boolean
  createdDay: number
  // Project roles of the workspace members (owner and admin see every project, D-09).
  roles: { person: Person; role: 'admin' | 'member' }[]
  // Who gets the tasks, with weights.
  assignees: [Person, number][]
  tags: { name: string; color: string }[]
  areas: string[]
  released: { name: string; day: number; theme: string }[]
  planned: { name: string; targetDay: number; todo: number }[]
  doneByRelease: number
  current: { done: number; review: number; inProgress: number; todo: number }
  backlog: number
  // Tasks of the current version given to the visitor with a due date (day offset): My tasks (D-68) always shows
  // something overdue, due today and in progress, whatever the anchor (the random ones vary with it).
  visitorAgenda?: { end: 'in_progress' | 'todo'; due: number }[]
}

const projectSpecs: ProjectSpec[] = [
  {
    key: 'ORB',
    name: 'Orbit Web',
    description:
      'The web app of **Orbit**, a scheduling tool for small teams: calendars, booking pages and reports.',
    changelogPublic: true,
    createdDay: -385,
    roles: [
      { person: leo, role: 'member' },
      { person: sofia, role: 'member' },
      { person: noah, role: 'member' },
    ],
    assignees: [
      [visitor, 25],
      [maya, 20],
      [leo, 20],
      [sofia, 20],
      [noah, 15],
    ],
    tags: [
      { name: 'frontend', color: 'blue' },
      { name: 'backend', color: 'indigo' },
      { name: 'api', color: 'teal' },
      { name: 'ux', color: 'pink' },
      { name: 'infra', color: 'gray' },
      { name: 'security', color: 'red' },
    ],
    areas: [
      'calendar',
      'booking page',
      'settings page',
      'notifications',
      'reports',
      'sign-in flow',
      'public API',
      'search',
      'team view',
      'event editor',
      'invite flow',
      'dashboard',
    ],
    released: [
      { name: '0.1.0', day: -345, theme: 'a first private beta: calendars and events' },
      { name: '0.2.0', day: -295, theme: 'sharing calendars with the team' },
      { name: '0.3.0', day: -245, theme: 'public booking pages' },
      { name: '1.0.0', day: -185, theme: 'the public launch' },
      { name: '1.1.0', day: -128, theme: 'reports and exports' },
      { name: '1.2.0', day: -72, theme: 'integrations and webhooks' },
      { name: '1.3.0', day: -22, theme: 'speed and accessibility' },
    ],
    planned: [
      { name: '1.4.0', targetDay: 12, todo: 0 },
      { name: '2.0.0', targetDay: 60, todo: 12 },
    ],
    doneByRelease: 22,
    current: { done: 9, review: 3, inProgress: 5, todo: 9 },
    backlog: 22,
    visitorAgenda: [
      { end: 'todo', due: -2 },
      { end: 'todo', due: 0 },
      { end: 'in_progress', due: 3 },
    ],
  },
  {
    key: 'MOB',
    name: 'Orbit Mobile',
    description: 'The iOS and Android apps of **Orbit**, built with React Native.',
    changelogPublic: false,
    createdDay: -235,
    roles: [
      { person: sofia, role: 'admin' },
      { person: leo, role: 'member' },
    ],
    assignees: [
      [visitor, 25],
      [maya, 20],
      [sofia, 35],
      [leo, 20],
    ],
    tags: [
      { name: 'ios', color: 'gray' },
      { name: 'android', color: 'green' },
      { name: 'sync', color: 'teal' },
      { name: 'ux', color: 'pink' },
      { name: 'offline', color: 'amber' },
    ],
    areas: [
      'home screen',
      'event list',
      'offline sync',
      'push notifications',
      'home screen widget',
      'settings screen',
      'login screen',
      'event editor',
      'calendar screen',
      'share sheet',
    ],
    released: [
      { name: '0.1.0', day: -195, theme: 'a first TestFlight build' },
      { name: '0.2.0', day: -118, theme: 'offline mode' },
      { name: '0.3.0', day: -42, theme: 'push notifications and widgets' },
    ],
    planned: [{ name: '0.4.0', targetDay: 20, todo: 0 }],
    doneByRelease: 20,
    current: { done: 5, review: 2, inProgress: 3, todo: 7 },
    backlog: 14,
  },
]

// --- Text ---------------------------------------------------------------------------------------------------

const titleTemplates: Record<TaskType, string[]> = {
  feat: [
    'Add filters to the {area}',
    'Add keyboard navigation to the {area}',
    'Add bulk actions to the {area}',
    'Let admins configure the {area}',
    'Add CSV export from the {area}',
    'Add search to the {area}',
    'Add a compact layout to the {area}',
    'Show recent activity in the {area}',
    'Add undo to the {area}',
    'Remember the last view of the {area}',
  ],
  fix: [
    'Fix crash when opening the {area}',
    'Fix wrong time zone in the {area}',
    'Fix layout overflow in the {area}',
    'Fix stale data after saving in the {area}',
    'Fix focus order in the {area}',
    'Fix double submit in the {area}',
    'Fix sorting in the {area}',
    'Fix scroll position reset in the {area}',
    'Fix missing loading state in the {area}',
  ],
  perf: [
    'Speed up the {area} query',
    'Cache {area} responses',
    'Lazy-load the {area}',
    'Reduce re-renders in the {area}',
  ],
  chore: [
    'Clean up unused code in the {area}',
    'Move {area} settings to config',
    'Add logging to the {area}',
    'Remove the old {area} feature flag',
  ],
  style: [
    'Polish spacing in the {area}',
    'Improve contrast in the {area}',
    'Align icons in the {area}',
    'Refresh the empty state of the {area}',
  ],
  test: [
    'Add end-to-end tests for the {area}',
    'Add unit tests for the {area} rules',
    'Fix flaky test in the {area}',
  ],
}

const upgrades = [
  'Upgrade React',
  'Upgrade TypeScript',
  'Upgrade the bundler',
  'Upgrade Tailwind CSS',
  'Upgrade the ORM',
  'Upgrade the Postgres driver',
  'Upgrade Playwright',
  'Upgrade the linter',
  'Upgrade Node.js in CI',
  'Rotate the API signing keys',
]

const descriptions: Record<TaskType, string[]> = {
  feat: [
    'Several teams asked for this in the last feedback round.\n\n**Acceptance criteria**\n- Works on desktop and mobile\n- Keyboard accessible\n- Mentioned in the changelog',
    'Part of the {theme} milestone.\n\n- [x] Design approved\n- [ ] Implementation\n- [ ] Docs',
    'Keep the first version small: no settings, sensible defaults.',
  ],
  fix: [
    '**Steps to reproduce**\n1. Open the {area}\n2. Change something and save\n3. Reload the page\n\n**Expected**: the change is kept.\n**Actual**: it is lost.',
    'Reported by a customer on Safari 18. Could not reproduce on Chrome.',
    'Happens only for users in a time zone with a half-hour offset.',
  ],
  perf: [
    'The p95 is above 800 ms on large workspaces. Target: under 200 ms.',
    'Profiled with the browser tools: most of the time goes into rendering the list.',
  ],
  chore: ['Nothing user-facing. Keeps the codebase healthy.'],
  style: ['See the latest design review for the expected spacing and colors.'],
  test: ['Covers the happy path and the main error cases.'],
}

const commentBodies = [
  'I can take this one.',
  'Pushed a first draft, feedback welcome.',
  'Can we split this into two tasks?',
  'Blocked by the API change, I will pick it up tomorrow.',
  'Tested on Safari and Firefox, all good.',
  'Added screenshots to the pull request.',
  'Let’s keep the scope small for this release.',
  'Nice catch!',
  'This also fixes the issue reported last week.',
  'I left a few comments on the pull request.',
  'Should we put this behind a feature flag?',
  'Merged, thanks!',
  'Could you double-check the empty state?',
  'Updated the copy after the design review.',
  'Reproduced locally, looking into it.',
  'The fix is on staging.',
  'Can we add a test for the edge case?',
  'Looks good to me.',
  'Works well on a slow 3G connection too.',
  'The docs are updated.',
]

const subtaskTitles = [
  'Write the spec',
  'Implement the API',
  'Build the UI',
  'Add tests',
  'Update the docs',
  'Check accessibility',
  'QA on staging',
  'Update the changelog',
]

// --- Randomness and time ------------------------------------------------------------------------------------

// mulberry32: small, fast, good enough for test data, and identical on every run.
function createRandom(seed: number) {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))
  return {
    next,
    int,
    chance: (p: number) => next() < p,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    weighted: <T>(items: readonly [T, number][]): T => {
      const total = items.reduce((sum, [, w]) => sum + w, 0)
      let r = next() * total
      for (const [item, w] of items) {
        r -= w
        if (r < 0) return item
      }
      return items[items.length - 1][0]
    },
    shuffle: <T>(items: readonly T[]): T[] => {
      const copy = [...items]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    },
    uuid: () => {
      const hex = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16)).join('')
      const variant = (8 + Math.floor(next() * 4)).toString(16)
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`
    },
  }
}
type Random = ReturnType<typeof createRandom>

const MINUTE = 60_000
const DAY = 86_400_000

export function buildDemoTemplate(anchor: Date): DemoTemplate {
  const random = createRandom(20261115)
  // Day 0 is the anchor's UTC day. History ends on day -1; nothing is written at or after the anchor.
  const day0 = Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate())
  const anchorDay: Day = new Date(day0).toISOString().slice(0, 10)
  const lastInstant = day0 - MINUTE
  const dayOf = (offset: number): Day => addDays(anchorDay, offset)

  // A working-hours time on a day (UTC), never after the end of day -1.
  const timeOn = (offset: number) =>
    Math.min(day0 + offset * DAY + random.int(8 * 60, 18 * 60 + 59) * MINUTE, lastInstant)

  // Most work happens on weekdays: a weekend day usually moves to the closest weekday.
  const workday = (offset: number, min: number, max: number) => {
    let d = offset
    const weekday = weekdayOf(dayOf(d))
    if (weekday === 5 && random.chance(0.85)) d -= 1
    if (weekday === 6 && random.chance(0.85)) d += 1
    return Math.max(min, Math.min(max, d))
  }

  const template: DemoTemplate = {
    anchor,
    users: people.map((p) => ({ id: p.id, name: p.name, email: p.email, isBot: true })),
    workspace: {
      id: DEMO_TEMPLATE_WORKSPACE_ID,
      name: 'Orbit (demo)',
      slug: 'demo-template',
      createdAt: new Date(day0 - 400 * DAY),
    },
    members: people.map((p) => ({
      id: `demo-member-${p.id}`,
      organizationId: DEMO_TEMPLATE_WORKSPACE_ID,
      userId: p.id,
      role: p.role,
      createdAt: new Date(day0 - 400 * DAY),
    })),
    projects: [],
    projectMembers: [],
    statuses: [],
    versions: [],
    tags: [],
    tasks: [],
    taskTags: [],
    subtasks: [],
    comments: [],
    events: [],
  }

  for (const spec of projectSpecs) {
    buildProject(spec)
  }

  // Global chronological order: identity ids of task_event follow it, and the clone keeps that order.
  template.events = template.events
    .map((e, index) => ({ e, index }))
    .sort(
      (a, b) =>
        (a.e.createdAt as Date).getTime() - (b.e.createdAt as Date).getTime() || a.index - b.index,
    )
    .map(({ e }) => e)

  return template

  function buildProject(spec: ProjectSpec) {
    const projectId = random.uuid()
    const createdAt = new Date(timeOn(spec.createdDay))
    template.projects.push({
      id: projectId,
      workspaceId: DEMO_TEMPLATE_WORKSPACE_ID,
      key: spec.key,
      name: spec.name,
      description: spec.description,
      changelogPublic: spec.changelogPublic,
      createdBy: visitor.id,
      createdAt,
      updatedAt: createdAt,
    })
    for (const { person, role } of spec.roles) {
      template.projectMembers.push({
        projectId,
        memberId: `demo-member-${person.id}`,
        role,
        createdAt,
      })
    }

    const statusKeys = generateNKeysBetween(null, null, defaultStatuses.length)
    const statusIds = defaultStatuses.map((s, i) => {
      const id = random.uuid()
      template.statuses.push({
        id,
        projectId,
        name: s.name,
        color: s.color,
        category: s.category,
        position: statusKeys[i],
        createdAt,
      })
      return id
    })
    const [backlogId, todoId, inProgressId, reviewId, doneId] = statusIds

    const tagIds = spec.tags.map((t) => {
      const id = random.uuid()
      template.tags.push({ id, projectId, name: t.name, color: t.color, createdAt })
      return id
    })

    // Versions: released ones at 16:00 UTC on their day, planned ones with a target date (D-60).
    const released = spec.released.map((v, i) => {
      const id = random.uuid()
      const releasedAt = new Date(day0 + v.day * DAY + 16 * 60 * MINUTE)
      const start = i === 0 ? spec.createdDay + 3 : spec.released[i - 1].day
      template.versions.push({
        id,
        projectId,
        ...semver(v.name),
        status: 'released',
        releasedAt,
        notes: `This release focuses on ${v.theme}.\n\nThanks to everyone who sent feedback during the cycle.`,
        createdAt: new Date(timeOn(start - 5)),
        updatedAt: releasedAt,
      })
      return { id, day: v.day, start, releasedAt, theme: v.theme }
    })
    const lastRelease = released[released.length - 1]
    const planned = spec.planned.map((v) => {
      const id = random.uuid()
      template.versions.push({
        id,
        projectId,
        ...semver(v.name),
        status: 'planned',
        targetDate: dayOf(v.targetDay),
        notes: '',
        createdAt: new Date(timeOn(lastRelease.day - 3)),
        updatedAt: new Date(timeOn(lastRelease.day - 3)),
      })
      return { id, ...v }
    })

    const titles = createTitlePool(random, spec.areas)
    const drafts: TaskDraft[] = []
    const draft = (d: Omit<TaskDraft, 'title' | 'type'> & { type?: TaskType }) => {
      const type = d.type ?? pickType(random)
      drafts.push({ ...d, type, title: titles.take(type) })
    }

    // Released versions: every task is done before the release. A few were carried over from the previous
    // version when it was released (D-21: version_changed at the release).
    released.forEach((v, i) => {
      for (let n = 0; n < spec.doneByRelease; n++) {
        const previous = released[i - 1]
        if (previous && n < 2) {
          const created = workday(
            random.int(previous.start, previous.day - 8),
            previous.start,
            previous.day - 6,
          )
          const started = workday(
            random.int(created + 1, previous.day - 1),
            created + 1,
            previous.day - 1,
          )
          draft({
            versionId: v.id,
            initialVersionId: previous.id,
            carriedAt: previous.releasedAt.getTime(),
            created,
            started,
            reviewed: workday(random.int(previous.day + 1, v.day - 3), previous.day + 1, v.day - 2),
            finished: v.day - 1,
            end: 'done',
            theme: v.theme,
          })
          continue
        }
        const created = workday(
          random.int(v.start - 12, v.day - 10),
          spec.createdDay + 1,
          v.day - 8,
        )
        draft({
          versionId: v.id,
          created,
          ...lifecycle(created, v.day - 1, 'done'),
          end: 'done',
          theme: v.theme,
        })
      }
    })

    // The current version (next planned): a mix of done, in review, in progress and to do.
    const current = planned[0]
    const recent = lastRelease.day
    const states: [TaskDraft['end'], number][] = [
      ['done', spec.current.done],
      ['review', spec.current.review],
      ['in_progress', spec.current.inProgress],
      ['todo', spec.current.todo],
    ]
    for (const [end, count] of states) {
      for (let n = 0; n < count; n++) {
        const created = workday(random.int(recent - 12, -3), recent - 12, -2)
        const steps =
          end === 'todo'
            ? { started: null, reviewed: null, finished: null }
            : lifecycle(created, -1, end)
        draft({ versionId: current.id, created, ...steps, end, theme: 'the next release' })
      }
    }
    for (const { end, due } of spec.visitorAgenda ?? []) {
      const created = workday(random.int(recent - 12, -4), recent - 12, -3)
      const steps =
        end === 'todo'
          ? { started: null, reviewed: null, finished: null }
          : lifecycle(created, -1, end)
      draft({
        versionId: current.id,
        created,
        ...steps,
        end,
        theme: 'the next release',
        assignee: visitor,
        due,
      })
    }
    // Later planned versions: tasks to do, often already scheduled.
    for (const v of planned.slice(1)) {
      for (let n = 0; n < v.todo; n++) {
        const created = workday(random.int(-60, -2), -60, -2)
        draft({
          versionId: v.id,
          created,
          started: null,
          reviewed: null,
          finished: null,
          end: 'todo',
          theme: 'the next major version',
          plannedFrom: random.int(14, v.targetDay - 12),
        })
      }
    }
    // Backlog: no version, rarely planned or assigned.
    for (let n = 0; n < spec.backlog; n++) {
      const created = workday(random.int(spec.createdDay + 5, -2), spec.createdDay + 5, -2)
      draft({
        versionId: null,
        created,
        started: null,
        reviewed: null,
        finished: null,
        end: 'backlog',
        theme: 'a later release',
      })
    }

    // Numbers follow creation order (D-20), so they are given once every task is drafted.
    const createdTimes = new Map<TaskDraft, number>()
    for (const d of drafts) createdTimes.set(d, timeOn(d.created))
    drafts.sort((a, b) => (createdTimes.get(a) as number) - (createdTimes.get(b) as number))

    const byStatus = new Map<string, { id: string; order: number }[]>()
    drafts.forEach((d, index) => {
      const statusId = {
        done: doneId,
        review: reviewId,
        in_progress: inProgressId,
        todo: todoId,
        backlog: backlogId,
      }[d.end]
      const taskRow = writeTask(d, index + 1, createdTimes.get(d) as number, statusId)
      const list = byStatus.get(statusId) ?? []
      // Done column: most recently completed first; the others by number.
      list.push({
        id: taskRow.id,
        order: d.end === 'done' ? -(taskRow.completedAt as Date).getTime() : taskRow.number,
      })
      byStatus.set(statusId, list)
    })
    // Kanban positions per column (fractional keys, D-50).
    for (const list of byStatus.values()) {
      list.sort((a, b) => a.order - b.order)
      const keys = generateNKeysBetween(null, null, list.length)
      list.forEach((item, i) => {
        const row = template.tasks.find((t) => t.id === item.id)
        if (row) row.position = keys[i]
      })
    }
    const projectRow = template.projects.find((p) => p.id === projectId)
    if (projectRow) projectRow.taskSeq = drafts.length

    function writeTask(d: TaskDraft, number: number, createdMs: number, statusId: string) {
      const id = random.uuid()
      const assignee =
        d.assignee ??
        (d.end === 'backlog' && !random.chance(0.3) ? null : random.weighted(spec.assignees))
      const creator = random.weighted(spec.assignees)
      const members = spec.assignees.map(([p]) => p)
      const events: (typeof taskEvent.$inferInsert)[] = []
      let last = createdMs
      const at = (offset: number) => {
        last = Math.min(Math.max(timeOn(offset), last + random.int(1, 20) * MINUTE), lastInstant)
        return last
      }
      const event = (
        time: number,
        type: (typeof taskEvent.$inferInsert)['type'],
        actor: string | null,
        payload: TaskEventPayload | null = null,
        credited: string | null = null,
      ) => {
        events.push({
          projectId,
          taskId: id,
          actorId: actor,
          type,
          payload,
          creditedUserId: credited,
          createdAt: new Date(time),
        })
      }
      const worker = assignee ?? creator

      // Created in the backlog column, or straight in Todo.
      const startsInBacklog = d.end === 'backlog' || random.chance(0.4)
      let status = startsInBacklog ? backlogId : todoId
      event(createdMs, 'created', creator.id)

      let version = d.initialVersionId ?? (random.chance(0.15) ? null : d.versionId)
      if (assignee) {
        event(at(d.created), 'assigned', creator.id, {
          field: 'assignee',
          from: null,
          to: assignee.id,
        })
      }
      const firstStep = d.started ?? (d.end === 'todo' ? -1 : null)
      if (version !== d.versionId && !d.initialVersionId) {
        // Planned into its version after creation.
        const when = firstStep === null ? d.created : random.int(d.created, firstStep)
        event(at(when), 'version_changed', maya.id, {
          field: 'version',
          from: version,
          to: d.versionId,
        })
        version = d.versionId
      }
      const move = (offset: number, to: string, actor: string) => {
        const time = at(offset)
        event(time, 'status_changed', actor, { field: 'status', from: status, to })
        status = to
        return time
      }
      if (d.end === 'todo' && status === backlogId) move(random.int(d.created, -1), todoId, maya.id)

      let completedAt: number | null = null
      if (d.started !== null) {
        if (status === backlogId) move(d.started, todoId, worker.id)
        move(d.started, inProgressId, worker.id)
        if (d.carriedAt) {
          // Not finished when its first version was released: moved to this one (D-21).
          last = Math.max(last, d.carriedAt)
          event(d.carriedAt, 'version_changed', visitor.id, {
            field: 'version',
            from: d.initialVersionId ?? null,
            to: d.versionId,
          })
          version = d.versionId
        }
      }
      if (d.reviewed !== null) {
        move(d.reviewed, reviewId, worker.id)
        // Review feedback: back to work, then into review again.
        const until = d.finished ?? -1
        if (until > d.reviewed && random.chance(0.4)) {
          const back = random.int(d.reviewed, until)
          move(back, inProgressId, random.pick(members).id)
          move(random.int(back, until), reviewId, worker.id)
        }
      }
      // Handed over to someone else while in progress (the credit follows the assignee, D-08).
      let finalAssignee = assignee
      if (assignee && d.started !== null && !d.assignee && random.chance(0.2)) {
        const next = random.pick(members.filter((m) => m.id !== assignee.id))
        event(at(d.reviewed ?? d.started), 'assigned', maya.id, {
          field: 'assignee',
          from: assignee.id,
          to: next.id,
        })
        finalAssignee = next
      }
      if (d.finished !== null) {
        const reviewer = random.pick(members.filter((m) => m.id !== worker.id))
        completedAt = move(d.finished, doneId, random.chance(0.6) ? worker.id : reviewer.id)
        // D-08: the assignee at the moment it is done gets the credit.
        event(
          completedAt,
          'completed',
          events[events.length - 1].actorId ?? null,
          null,
          finalAssignee?.id ?? null,
        )
      }

      // Planning dates (D-07): most started or scheduled tasks have them.
      let startDate: Day | null = null
      let dueDate: Day | null = null
      if (d.due !== undefined) {
        // The visitor's agenda: a fixed due date, started on its start day when the work began.
        startDate = d.started === null ? null : dayOf(Math.min(d.started, d.due))
        dueDate = dayOf(d.due)
      } else if (d.finished === null && d.started !== null && random.chance(0.8)) {
        // Work in progress: about a third is overdue (stats, Gantt), the rest due soon.
        startDate = dayOf(d.started)
        const end = random.chance(0.35) ? random.int(-6, -1) : random.int(1, 12)
        dueDate = dayOf(Math.max(d.started, end))
      } else if (d.started !== null && random.chance(0.6)) {
        startDate = dayOf(d.started)
        dueDate = dayOf((d.finished ?? d.started) + random.int(0, 2))
      } else if (d.end === 'todo' && random.chance(0.6)) {
        const from = d.plannedFrom ?? random.int(1, 9)
        startDate = dayOf(from)
        dueDate = dayOf(from + random.int(1, 6))
      } else if (d.end === 'todo' && random.chance(0.3)) {
        dueDate = dayOf(random.int(3, 20))
      }
      const workEnd = d.finished ?? -1
      if (dueDate && random.chance(0.4)) {
        const when = d.started ?? d.created
        event(at(Math.min(when, workEnd)), 'updated', worker.id, {
          field: 'due_date',
          from: null,
          to: dueDate,
        })
      }

      const hasDescription = random.chance(d.end === 'backlog' ? 0.25 : 0.45)
      const description = hasDescription
        ? random
            .pick(descriptions[d.type])
            .replace('{theme}', d.theme)
            .replace('{area}', random.pick(spec.areas))
        : ''
      if (hasDescription && d.started !== null && random.chance(0.7)) {
        event(at(random.int(d.started, workEnd)), 'updated', worker.id, {
          field: 'description',
          from: null,
          to: null,
        })
      }

      // Comments: more on tasks that went through review.
      const commentCount =
        d.end === 'backlog'
          ? random.chance(0.2)
            ? 1
            : 0
          : random.weighted<number>([
              [0, 10],
              [1, 22],
              [2, 30],
              [3, 22],
              [4, 16],
            ])
      const commentEnd = Math.max(d.created, d.finished ?? -1)
      const commentDays = Array.from({ length: commentCount }, () =>
        workday(random.int(d.created, commentEnd), d.created, commentEnd),
      ).sort((a, b) => a - b)
      for (const offset of commentDays) {
        const author = random.chance(0.5) ? worker : random.pick(members)
        const time = at(offset)
        template.comments.push({
          id: random.uuid(),
          taskId: id,
          authorId: author.id,
          body: random.pick(commentBodies),
          createdAt: new Date(time),
        })
        event(time, 'commented', author.id)
      }

      // Sub-tasks (D-06): all done on a done task, partly done on a task in progress.
      if (random.chance(0.3)) {
        const count = random.int(2, 5)
        const titlesOf = random.shuffle(subtaskTitles).slice(0, count)
        const keys = generateNKeysBetween(null, null, count)
        const doneCount =
          d.end === 'done'
            ? count
            : d.end === 'review'
              ? count - 1
              : d.end === 'in_progress'
                ? random.int(0, count - 1)
                : 0
        titlesOf.forEach((title, i) => {
          template.subtasks.push({
            id: random.uuid(),
            taskId: id,
            title,
            done: i < doneCount,
            position: keys[i],
            createdAt: new Date(createdMs),
          })
        })
      }

      const taskTagIds = random.shuffle(tagIds).slice(
        0,
        random.weighted([
          [0, 25],
          [1, 50],
          [2, 25],
        ]),
      )
      for (const tagId of taskTagIds) template.taskTags.push({ taskId: id, tagId })
      // Tags added during triage: an `updated` event from no tags to the final ones.
      if (taskTagIds.length > 0 && random.chance(0.4)) {
        event(at(random.int(d.created, workEnd)), 'updated', maya.id, {
          field: 'tags',
          from: [],
          to: [...taskTagIds].sort(),
        })
      }

      const row = {
        id,
        projectId,
        number,
        title: d.title,
        description,
        type: d.type,
        statusId,
        position: 'a0',
        versionId: d.versionId,
        assigneeId: finalAssignee?.id ?? null,
        createdBy: creator.id,
        startDate,
        dueDate,
        completedAt: completedAt === null ? null : new Date(completedAt),
        createdAt: new Date(createdMs),
        updatedAt: new Date(Math.max(...events.map((e) => (e.createdAt as Date).getTime()))),
      }
      template.tasks.push(row)
      template.events.push(...events)
      return row
    }
  }

  // Started, reviewed and finished days of a task created on `created` and worked on until `until` at most.
  function lifecycle(created: number, until: number, end: TaskDraft['end']) {
    const span = Math.max(1, until - created)
    const started = workday(
      created + random.int(1, Math.max(1, Math.floor(span * 0.5))),
      created + 1,
      until,
    )
    if (end === 'in_progress') return { started, reviewed: null, finished: null }
    const reviewed = workday(
      started + random.int(1, Math.max(1, Math.floor((until - started) * 0.6))),
      started,
      until,
    )
    if (end === 'review') return { started, reviewed, finished: null }
    const finished = workday(
      reviewed + random.int(0, Math.max(0, until - reviewed)),
      reviewed,
      until,
    )
    return { started, reviewed, finished }
  }
}

type TaskDraft = {
  title: string
  type: TaskType
  versionId: string | null
  // Version it was created in before being carried over at a release (D-21).
  initialVersionId?: string
  carriedAt?: number
  // Day offsets (negative = past) of the steps; null when the task did not get there.
  created: number
  started: number | null
  reviewed: number | null
  finished: number | null
  end: 'done' | 'review' | 'in_progress' | 'todo' | 'backlog'
  theme: string
  // First planned day of a task of a later version (Gantt).
  plannedFrom?: number
  // The visitor's agenda (spec.visitorAgenda): a fixed assignee and due day.
  assignee?: Person
  due?: number
}

function semver(name: string) {
  const [major, minor, patch] = name.split('.').map(Number)
  return { major, minor, patch }
}

function pickType(random: Random): TaskType {
  return random.weighted<TaskType>([
    ['feat', 42],
    ['fix', 28],
    ['perf', 8],
    ['chore', 9],
    ['style', 6],
    ['test', 7],
  ])
}

// Unique titles per project: every template × area, shuffled, taken in turn.
function createTitlePool(random: Random, areas: string[]) {
  const pools = new Map<TaskType, string[]>()
  for (const [type, templates] of Object.entries(titleTemplates) as [TaskType, string[]][]) {
    const titles = templates.flatMap((t) => areas.map((area) => t.replace('{area}', area)))
    pools.set(type, random.shuffle(type === 'chore' ? [...titles, ...upgrades] : titles))
  }
  const used = new Map<TaskType, number>()
  return {
    take(type: TaskType): string {
      const pool = pools.get(type) as string[]
      const n = used.get(type) ?? 0
      used.set(type, n + 1)
      // Pools are larger than any project needs; the suffix only guards against a future spec change.
      return n < pool.length
        ? pool[n]
        : `${pool[n % pool.length]} (part ${Math.floor(n / pool.length) + 1})`
    },
  }
}

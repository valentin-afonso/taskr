import { describe, expect, it } from 'vitest'

import {
  buildDemoTemplate,
  DEMO_BOT_IDS,
  DEMO_VISITOR_ID,
} from '#/features/demo/server/template-data'
import { myTaskGroupOf } from '#/features/tasks/my-tasks.rules'

const anchor = new Date('2026-11-15T10:30:00Z')
const template = buildDemoTemplate(anchor)
const time = (d: unknown) => (d as Date).getTime()

describe('buildDemoTemplate', () => {
  it('is deterministic for a given anchor', () => {
    const again = buildDemoTemplate(anchor)
    expect(again.tasks).toEqual(template.tasks)
    expect(again.events).toEqual(template.events)
  })

  it('has the volume of D-24: about 300 tasks and 3,000 events, 4 bots and the visitor', () => {
    expect(template.tasks.length).toBeGreaterThanOrEqual(270)
    expect(template.tasks.length).toBeLessThanOrEqual(330)
    expect(template.events.length).toBeGreaterThanOrEqual(2500)
    expect(template.events.length).toBeLessThanOrEqual(3500)
    expect(template.users.map((u) => u.id).sort()).toEqual(
      [...DEMO_BOT_IDS, DEMO_VISITOR_ID].sort(),
    )
    expect(template.users.every((u) => u.isBot)).toBe(true)
    expect(template.members.find((m) => m.userId === DEMO_VISITOR_ID)?.role).toBe('owner')
  })

  it('spreads the history over about a year, ending before the anchor', () => {
    const times = template.events.map((e) => time(e.createdAt))
    const lastDay = Date.UTC(2026, 10, 15)
    expect(Math.max(...times)).toBeLessThan(lastDay)
    expect(Math.min(...times)).toBeLessThan(lastDay - 330 * 86_400_000)
    // Sorted, so that identity ids follow the chronology.
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('numbers tasks per project in creation order, with task_seq at the last number', () => {
    for (const project of template.projects) {
      const tasks = template.tasks
        .filter((t) => t.projectId === project.id)
        .sort((a, b) => a.number - b.number)
      expect(tasks.map((t) => t.number)).toEqual(tasks.map((_, i) => i + 1))
      expect(project.taskSeq).toBe(tasks.length)
      const created = tasks.map((t) => time(t.createdAt))
      expect(created).toEqual([...created].sort((a, b) => a - b))
    }
  })

  it('keeps tasks consistent: done ⇔ completed_at, start ≤ due, unique titles per project', () => {
    const doneStatuses = new Set(
      template.statuses.filter((s) => s.category === 'done').map((s) => s.id),
    )
    for (const t of template.tasks) {
      expect(t.completedAt !== null).toBe(doneStatuses.has(t.statusId))
      if (t.startDate && t.dueDate) expect(t.startDate <= t.dueDate).toBe(true)
    }
    for (const project of template.projects) {
      const titles = template.tasks.filter((t) => t.projectId === project.id).map((t) => t.title)
      expect(new Set(titles).size).toBe(titles.length)
    }
  })

  it('only has done tasks in released versions, completed before the release (D-14, D-21)', () => {
    const doneStatuses = new Set(
      template.statuses.filter((s) => s.category === 'done').map((s) => s.id),
    )
    for (const v of template.versions.filter((v) => v.status === 'released')) {
      const tasks = template.tasks.filter((t) => t.versionId === v.id)
      expect(tasks.length).toBeGreaterThan(0)
      for (const t of tasks) {
        expect(doneStatuses.has(t.statusId)).toBe(true)
        expect(time(t.completedAt)).toBeLessThan(time(v.releasedAt))
      }
    }
  })

  it('credits every completion to the assignee of the task (D-08), and the visitor has some', () => {
    const completed = template.events.filter((e) => e.type === 'completed')
    const assignees = new Map(template.tasks.map((t) => [t.id, t.assigneeId]))
    for (const e of completed) expect(e.creditedUserId).toBe(assignees.get(e.taskId))
    expect(completed.filter((e) => e.creditedUserId === DEMO_VISITOR_ID).length).toBeGreaterThan(40)
  })

  it('has a current version with work in progress, overdue tasks and planned dates for the Gantt', () => {
    const today = '2026-11-15'
    const open = template.tasks.filter((t) => t.completedAt === null)
    expect(open.some((t) => t.dueDate && t.dueDate < today)).toBe(true)
    expect(open.some((t) => t.startDate && t.startDate > today)).toBe(true)
    expect(template.versions.filter((v) => v.status === 'planned').every((v) => v.targetDate)).toBe(
      true,
    )
  })

  it('gives the visitor tasks overdue, due today and in progress, whatever the anchor (D-68)', () => {
    for (const day of ['2026-11-15', '2026-11-16', '2026-11-21', '2027-02-28']) {
      const anchored = buildDemoTemplate(new Date(`${day}T10:30:00Z`))
      const category = new Map(anchored.statuses.map((s) => [s.id, s.category]))
      const groups = new Set(
        anchored.tasks
          .filter((t) => t.assigneeId === DEMO_VISITOR_ID && t.completedAt === null)
          .map((t) =>
            myTaskGroupOf(
              { category: category.get(t.statusId) ?? 'todo', dueDate: t.dueDate ?? null },
              day,
            ),
          ),
      )
      expect(groups).toContain('overdue')
      expect(groups).toContain('today')
      expect(groups).toContain('in_progress')
    }
  })

  it('writes comments with a commented event at the same time', () => {
    const commented = template.events.filter((e) => e.type === 'commented')
    expect(commented.length).toBe(template.comments.length)
    expect(template.comments.length).toBeGreaterThan(200)
  })
})

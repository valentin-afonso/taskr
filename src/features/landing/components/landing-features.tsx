import { ChartGantt, Columns3, List } from 'lucide-react'
import type { ReactNode } from 'react'

import { Kbd } from '#/components/kbd'
import { TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { cn } from '#/lib/utils'

// The main features of the app (2026-11-18). Each one opens on a piece of the real interface (version diamonds of
// the sidebar, type badges, view switch, a changelog line, a contribution grid, keys) rather than on an icon:
// decorative, so hidden from screen readers; the title and the sentence carry the meaning.
const features: { title: string; text: string; specimen: ReactNode }[] = [
  {
    title: 'Versioned projects',
    text: 'Plan work in semver versions. Releasing one locks it, and the next stays planned until it ships.',
    specimen: <VersionsSpecimen />,
  },
  {
    title: 'List, board and Gantt',
    text: 'Three views of the same tasks: group and sort the list, drag cards across columns, move bars on a timeline.',
    specimen: <ViewsSpecimen />,
  },
  {
    title: 'Typed tasks',
    text: 'Each task is a feat, fix, perf, chore, style or test, with tags, sub-tasks, comments and its full history.',
    specimen: (
      <span className="flex gap-1.5">
        <TaskTypeBadge type="feat" />
        <TaskTypeBadge type="fix" />
        <TaskTypeBadge type="perf" />
      </span>
    ),
  },
  {
    title: 'Changelog on release',
    text: 'Releasing a version writes its changelog from the features and fixes that are done. Publish it on a public page.',
    specimen: <ChangelogSpecimen />,
  },
  {
    title: 'Contribution grids',
    text: 'A year of activity for every project and every teammate, with progress and velocity alongside.',
    specimen: <GridSpecimen />,
  },
  {
    title: 'Keyboard first',
    text: 'Open the command palette to jump to any project or task. Common actions have a shortcut, and ? lists them.',
    specimen: (
      <span className="flex items-center gap-3">
        <Kbd keys={['Mod', 'K']} />
        <Kbd keys={['?']} />
      </span>
    ),
  },
]

export function LandingFeatures() {
  return (
    <section
      aria-labelledby="features-title"
      // Little space above: the faded bottom of the hero grid already separates the two.
      className="mx-auto w-full max-w-6xl px-4 pt-8 pb-20 sm:px-6 sm:pt-10 sm:pb-28"
    >
      <h2 id="features-title" className="text-xl font-bold tracking-tight">
        From backlog to changelog
      </h2>
      <ul className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <li key={feature.title} className="flex flex-col border-t pt-6">
            {/* The fixed height lines the specimens up across a row of columns. Phone: one column, nothing to line
              up, so each specimen sits at the same distance under its rule (2026-11-18). */}
            <div aria-hidden className="flex h-14 items-end max-sm:h-auto">
              {feature.specimen}
            </div>
            <h3 className="mt-5 text-base font-semibold">{feature.title}</h3>
            <p className="mt-1.5 max-w-[42ch] text-sm text-muted-foreground">{feature.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// The versions of the sidebar: released = full grey diamond, the current planned one = hollow, in bold black.
function VersionsSpecimen() {
  return (
    <span className="flex items-center gap-4 font-mono text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">
        <span className="size-2 rotate-45 bg-border-strong" />
        1.3.0
      </span>
      <span className="flex items-center gap-2 font-semibold">
        <span className="size-2 rotate-45 border border-foreground" />
        1.4.0
      </span>
    </span>
  )
}

// The view switch of the tasks page, on the board.
function ViewsSpecimen() {
  const views = [
    { label: 'List', icon: List, active: false },
    { label: 'Board', icon: Columns3, active: true },
    { label: 'Gantt', icon: ChartGantt, active: false },
  ]
  return (
    <span className="flex rounded-md border bg-sunken p-0.5">
      {views.map(({ label, icon: Icon, active }) => (
        <span
          key={label}
          className={cn(
            'flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium',
            active
              ? 'bg-background text-foreground outline outline-1 outline-border'
              : 'text-muted-foreground',
          )}
        >
          <Icon className="size-4" />
          {label}
        </span>
      ))}
    </span>
  )
}

// One line of a changelog: the version, then a done task by its key.
function ChangelogSpecimen() {
  return (
    <span className="flex items-baseline gap-3 text-sm">
      <span className="font-mono font-semibold">1.4.0</span>
      <span className="font-mono text-xs text-muted-foreground">WEB-42</span>
      <span>Export tasks as CSV</span>
    </span>
  )
}

// A few weeks of a contribution grid, in the grey ramp of the app, busier towards today. Integer hash rather than
// Math.sin: the server and the browser must compute the same levels (hydration).
const gridWeeks = 18
const gridLevels = Array.from({ length: gridWeeks * 7 }, (_, i) => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  const week = Math.floor(i / 7)
  const value = ((h >>> 0) / 4294967296) * (0.45 + (week / gridWeeks) * 0.75)
  return value < 0.3 ? 0 : value < 0.5 ? 1 : value < 0.68 ? 2 : value < 0.85 ? 3 : 4
})
const gridFills = ['fill-chart-5', 'fill-chart-4', 'fill-chart-3', 'fill-chart-2', 'fill-chart-1']

function GridSpecimen() {
  const cell = 6
  const step = cell + 2
  return (
    <svg aria-hidden width={gridWeeks * step - 2} height={7 * step - 2} className="block">
      {gridLevels.map((level, i) => (
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed grid, the index is the day.
          key={i}
          x={Math.floor(i / 7) * step}
          y={(i % 7) * step}
          width={cell}
          height={cell}
          rx={1}
          className={gridFills[level]}
        />
      ))}
    </svg>
  )
}

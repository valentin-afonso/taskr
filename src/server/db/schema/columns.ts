// Column helpers shared by the domain schema files.
import { customType, timestamp } from 'drizzle-orm/pg-core'

export const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()

export const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

// Ordering key (kanban columns, cards, sub-tasks). Keys are compared byte by byte, so the column uses the "C"
// collation: with a locale collation, 'B' < 'a' would not hold and the order would break.
export const orderKey = customType<{ data: string }>({
  dataType: () => 'text COLLATE "C"',
})

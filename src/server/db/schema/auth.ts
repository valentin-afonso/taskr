// Better Auth tables (core + organization + database rate limit).
//
// Written by hand from the field definitions of the installed better-auth (1.7.22, `getAuthTables`), because
// its CLI could not be run here. Keys of each table object (`emailVerified`, `userId`…) must match Better Auth's
// field names: the Drizzle adapter maps by key. Columns are snake_case in Postgres.
// Better Auth generates its own text ids. Dates are timestamptz.
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    // IANA time zone of the viewer (D-23): the days of the grids and "today" (overdue tasks, velocity weeks) are
    // computed in it. Detected by the browser on the first signed-in visit, changeable on the profile page. Null
    // until then (UTC is used). Declared in Better Auth's additionalFields so that the session carries it.
    timezone: text('timezone'),
    // Demo visitor (D-03), set by Better Auth's anonymous plugin. Deleted with their sandbox after 24 h (BR-201).
    isAnonymous: boolean('is_anonymous').notNull().default(false),
    // Fictional teammate of the demo (D-24): no account row, so no way to sign in. Shared by every sandbox.
    // Not a Better Auth field: only Taskr's own queries read it.
    isBot: boolean('is_bot').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Hourly purge of the demo visitors older than 24 h (P-15 → D-62).
    index('user_anonymous_created_at_idx').on(t.createdAt).where(sql`${t.isAnonymous}`),
  ],
)

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Set by the organization plugin. Not used to pick the workspace: it comes from the URL (/w/$workspace).
    activeOrganizationId: text('active_organization_id'),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      withTimezone: true,
      mode: 'date',
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      withTimezone: true,
      mode: 'date',
    }),
    scope: text('scope'),
    // PBKDF2 hash, format pbkdf2$<iterations>$<salt>$<hash> (D-11, D-38).
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)

// Workspace (D-02). Deleting it cascades to its members and invitations (BR-012).
export const organization = pgTable('organization', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  logo: text('logo'),
  createdAt: createdAt(),
  metadata: text('metadata'),
})

// Workspace membership, role owner / admin / member (D-09).
export const member = pgTable(
  'member',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    createdAt: createdAt(),
  },
  (t) => [
    // One membership per user and workspace; also serves lookups by workspace.
    uniqueIndex('member_organization_id_user_id_uidx').on(t.organizationId, t.userId),
    index('member_user_id_idx').on(t.userId),
  ],
)

// Invitation links (D-10): bound to an email, expire after 7 days.
export const invitation = pgTable(
  'invitation',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role'),
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    createdAt: createdAt(),
    inviterId: text('inviter_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [
    index('invitation_organization_id_idx').on(t.organizationId),
    index('invitation_email_idx').on(t.email),
    index('invitation_inviter_id_idx').on(t.inviterId),
  ],
)

// Better Auth rate limit storage (D-30). lastRequest is a Unix time in milliseconds.
export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { getPublicChangelog } from '#/features/changelog/changelog.functions'
import { publicChangelogCacheControl } from '#/features/changelog/changelog.rules'
import { publicChangelogRefSchema } from '#/features/changelog/changelog.schemas'
import { PublicChangelogPage } from '#/features/changelog/components/public-changelog-page'

// Public changelog: /changelog/$workspace/$project (C-06 → D-56), no account needed, SSR (D-15). 404 when the
// project does not exist or keeps its changelog private.
export const Route = createFileRoute('/changelog/$workspace/$project')({
  loader: async ({ params }) => {
    const ref = { workspace: params.workspace, project: params.project }
    if (!publicChangelogRefSchema.safeParse(ref).success) throw notFound()
    return { changelog: await getPublicChangelog({ data: ref }) }
  },
  // Short shared cache, no purge (C-05 → D-56). Only on a page that was found: a 404 is not cached as public.
  headers: ({ loaderData }) =>
    loaderData ? { 'Cache-Control': publicChangelogCacheControl } : undefined,
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: 'Changelog not found · Taskr' }] }
    const { project, released } = loaderData.changelog
    const latest = released[0]?.version.name
    const description = latest
      ? `Release notes of ${project.name}, latest version ${latest}: new features, bug fixes and performance improvements.`
      : `Release notes of ${project.name}.`
    return {
      meta: [
        { title: `${project.name} changelog` },
        { name: 'description', content: description },
        { property: 'og:title', content: `${project.name} changelog` },
        { property: 'og:description', content: description },
        { property: 'og:type', content: 'website' },
      ],
    }
  },
  component: PublicChangelogRoute,
  notFoundComponent: PublicChangelogNotFound,
})

function PublicChangelogRoute() {
  const { changelog } = Route.useLoaderData()
  return <PublicChangelogPage changelog={changelog} />
}

function PublicChangelogNotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <h1 className="text-xl font-semibold">Changelog not found</h1>
      <p className="text-sm text-muted-foreground">
        This project does not exist, or its changelog is not public.
      </p>
      <Link to="/" className="text-sm underline">
        Back to home
      </Link>
    </main>
  )
}

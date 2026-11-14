import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'

type Member = { id: string; name: string; email: string; role: string }

export function MembersCard({ members }: { members: Member[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>
          {members.length} member{members.length > 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{m.name}</p>
                <p className="truncate text-sm text-muted-foreground">{m.email}</p>
              </div>
              <span className="rounded-full border px-2 py-0.5 text-xs capitalize">{m.role}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

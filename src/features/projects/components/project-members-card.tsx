import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { NativeSelect } from '#/components/native-select'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import {
  type ProjectMemberRow,
  removeProjectMember,
  setProjectMember,
} from '#/features/projects/project.functions'
import type { ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { useAction } from '#/lib/use-action'

const projectRoles: ProjectRole[] = ['member', 'admin']

// D-09, D-41: workspace owners / admins are admins of every project; other workspace members get a project role.
// Removing someone unassigns their tasks in the project (D-42).
export function ProjectMembersCard({
  projectRef,
  members,
}: {
  projectRef: ProjectRef
  members: ProjectMemberRow[]
}) {
  const { run, pending, error } = useAction()
  const inProject = members.filter((m) => m.role !== null)
  const candidates = members.filter((m) => m.role === null)
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const memberId = String(form.get('memberId') ?? '')
    const role = form.get('role') === 'admin' ? 'admin' : 'member'
    if (!memberId) return
    if (await run(() => setProjectMember({ data: { ...projectRef, memberId, role } }))) {
      formElement.reset()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>
          Workspace owners and admins manage every project. Add the other workspace members who work
          on this one.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <ul className="divide-y">
          {inProject.map((m) => (
            <li key={m.memberId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{m.name}</p>
                <p className="truncate text-sm text-muted-foreground">{m.email}</p>
              </div>
              {m.inherited ? (
                <span className="text-sm text-muted-foreground">
                  Admin · workspace <span className="capitalize">{m.workspaceRole}</span>
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <NativeSelect
                    aria-label={`Role of ${m.name}`}
                    value={m.role ?? 'member'}
                    disabled={pending}
                    onChange={(e) =>
                      run(() =>
                        setProjectMember({
                          data: {
                            ...projectRef,
                            memberId: m.memberId,
                            role: e.target.value === 'admin' ? 'admin' : 'member',
                          },
                        }),
                      )
                    }
                  >
                    {projectRoles.map((role) => (
                      <option key={role} value={role}>
                        {role === 'admin' ? 'Admin' : 'Member'}
                      </option>
                    ))}
                  </NativeSelect>
                  {confirmRemove === m.memberId ? (
                    <>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={pending}
                        onClick={async () => {
                          await run(() =>
                            removeProjectMember({ data: { ...projectRef, memberId: m.memberId } }),
                          )
                          setConfirmRemove(null)
                        }}
                      >
                        Remove
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(null)}>
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(m.memberId)}>
                      Remove
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        {confirmRemove ? (
          <p className="text-sm text-muted-foreground">
            Their tasks in this project will be unassigned.
          </p>
        ) : null}

        {candidates.length > 0 ? (
          <form onSubmit={onAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-1 flex-col gap-2">
              <Label htmlFor="add-member">Add a workspace member</Label>
              <NativeSelect id="add-member" name="memberId" required defaultValue="">
                <option value="" disabled>
                  Choose someone…
                </option>
                {candidates.map((m) => (
                  <option key={m.memberId} value={m.memberId}>
                    {m.name} ({m.email})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="add-member-role">Role</Label>
              <NativeSelect id="add-member-role" name="role" defaultValue="member">
                {projectRoles.map((role) => (
                  <option key={role} value={role}>
                    {role === 'admin' ? 'Admin' : 'Member'}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={pending}>
              Add
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            Every workspace member already has access. Invite people to the workspace from its
            settings.
          </p>
        )}
        <FormError message={error} />
      </CardContent>
    </Card>
  )
}

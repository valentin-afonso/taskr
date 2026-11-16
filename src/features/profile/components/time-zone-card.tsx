import { type FormEvent, useEffect, useState } from 'react'

import { FormError } from '#/components/form-error'
import { NativeSelect } from '#/components/native-select'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import { updateMyTimeZone } from '#/features/profile/profile.functions'
import { useAction } from '#/lib/use-action'

// D-23: the time zone is detected by the browser and can be changed here.
export function TimeZoneCard({ timeZone }: { timeZone: string | null }) {
  const current = timeZone ?? 'UTC'
  const [value, setValue] = useState(current)
  // The list comes from the browser after hydration: the server's list may differ, so the first render only shows
  // the saved value.
  const [zones, setZones] = useState<string[]>([current])
  const [detected, setDetected] = useState<string | null>(null)
  const { run, pending, error } = useAction()
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const all =
      typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
    setZones(all.includes(current) ? all : [current, ...all])
    setDetected(Intl.DateTimeFormat().resolvedOptions().timeZone ?? null)
  }, [current])

  async function save(timeZone: string) {
    setSaved(false)
    const result = await run(() => updateMyTimeZone({ data: { timeZone } }))
    if (result) {
      setValue(timeZone)
      setSaved(true)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void save(value)
  }

  return (
    // #settings: the "Settings" entry of the account menu (2026-11-17).
    <Card id="settings" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>Time zone</CardTitle>
        <CardDescription>
          Days in the activity grids, overdue tasks and weekly velocity follow this time zone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="time-zone">Time zone</Label>
              <NativeSelect
                id="time-zone"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value)
                  setSaved(false)
                }}
              >
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone.replaceAll('_', ' ')}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={pending || value === current}>
              Save
            </Button>
            {detected && detected !== current ? (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => void save(detected)}
              >
                Use this device's ({detected.replaceAll('_', ' ')})
              </Button>
            ) : null}
          </div>
          {saved ? (
            <p className="text-sm text-muted-foreground" role="status">
              Saved.
            </p>
          ) : null}
          <FormError message={error} />
        </form>
      </CardContent>
    </Card>
  )
}

import { colorDotClass, colorNames } from '#/lib/colors'
import { cn } from '#/lib/utils'

// Radio group of color swatches, read with FormData under `name`.
export function ColorPicker({
  name,
  defaultValue,
  label = 'Color',
}: {
  name: string
  defaultValue: string
  label?: string
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {colorNames.map((color) => (
          <label key={color} className="cursor-pointer" title={color}>
            <input
              type="radio"
              name={name}
              value={color}
              defaultChecked={color === defaultValue}
              className="peer sr-only"
            />
            <span
              className={cn(
                'block size-5 rounded-full ring-offset-2 ring-offset-background',
                // The radio is visually hidden: its keyboard focus shows on the swatch (same color as :focus-visible).
                'peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-(--focus)',
                colorDotClass(color),
              )}
            />
            <span className="sr-only">{color}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

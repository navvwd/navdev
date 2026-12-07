import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import { cn } from '../../lib/cn'

const control =
  'w-full rounded-[12px] border border-transparent bg-fill-strong px-3.5 text-[16px] text-ink placeholder:text-subtle transition-[background-color,border-color,box-shadow] duration-200 focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent-soft disabled:opacity-50 aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-soft'

interface Wrap {
  label?: string
  hint?: string
  error?: string | null
  className?: string
  children: (id: string) => ReactNode
}

export function FieldWrap({ label, hint, error, className, children }: Wrap) {
  const id = useId()
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="pl-1 text-[13px] text-muted">
          {label}
        </label>
      )}
      {children(id)}
      {error ? (
        <p className="text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12.5px] text-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string | null; wrapClass?: string }

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, wrapClass, className, ...rest },
  ref,
) {
  return (
    <FieldWrap label={label} hint={hint} error={error} className={wrapClass}>
      {(id) => (
        <input ref={ref} id={id} aria-invalid={!!error} className={cn(control, 'h-11', className)} {...rest} />
      )}
    </FieldWrap>
  )
})

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string; error?: string | null; wrapClass?: string }

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, wrapClass, className, rows = 3, ...rest },
  ref,
) {
  return (
    <FieldWrap label={label} hint={hint} error={error} className={wrapClass}>
      {(id) => (
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          aria-invalid={!!error}
          className={cn(control, 'resize-y py-2.5 leading-relaxed', className)}
          {...rest}
        />
      )}
    </FieldWrap>
  )
})

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  hint?: string
  error?: string | null
  wrapClass?: string
  options: { value: string; label: string }[]
}

export function Select({ label, hint, error, wrapClass, className, options, ...rest }: SelectProps) {
  return (
    <FieldWrap label={label} hint={hint} error={error} className={wrapClass}>
      {(id) => (
        <div className="relative">
          <select
            id={id}
            aria-invalid={!!error}
            className={cn(control, 'h-11 cursor-pointer appearance-none truncate pr-10', className)}
            {...rest}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-accent" aria-hidden />
        </div>
      )}
    </FieldWrap>
  )
}

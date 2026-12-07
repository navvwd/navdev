import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m as motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

type Kind = 'success' | 'error' | 'info'
interface Toast {
  id: number
  kind: Kind
  message: string
  action?: { label: string; run: () => void }
}

interface ToastCtx {
  toast: (message: string, kind?: Kind, action?: Toast['action']) => void
}

const Ctx = createContext<ToastCtx | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((t) => t.id !== id)), [])

  const toast = useCallback<ToastCtx['toast']>(
    (message, kind = 'success', action) => {
      const id = ++seq.current
      setItems((xs) => [...xs.slice(-2), { id, kind, message, action }])
      setTimeout(() => dismiss(id), kind === 'error' ? 6000 : action ? 5000 : 2600)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(86px+max(14px,env(safe-area-inset-bottom)))] z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              className="glass-strong pointer-events-auto flex max-w-md items-center gap-3 rounded-full py-3 pr-5 pl-4 text-[15px] font-medium text-ink"
              role={t.kind === 'error' ? 'alert' : 'status'}
            >
              {t.kind === 'success' && <CheckCircle2 className="size-[18px] shrink-0 text-success" />}
              {t.kind === 'error' && <AlertCircle className="size-4 shrink-0 text-danger" />}
              {t.kind === 'info' && <Info className="size-[18px] shrink-0 text-accent" />}
              <span className="leading-snug">{t.message}</span>
              {t.action && (
                <button
                  className="ml-1 shrink-0 rounded-full px-2 py-0.5 text-[15px] font-semibold text-accent hover:bg-accent-soft"
                  onClick={() => {
                    t.action!.run()
                    dismiss(t.id)
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useToast must be used inside ToastProvider')
  return c
}

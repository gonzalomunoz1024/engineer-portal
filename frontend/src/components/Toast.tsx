import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Icon } from './ui/Icons'

interface ToastMsg {
  id: number
  text: string
  tone: 'ok' | 'error'
  action?: { label: string; onClick: () => void }
}

const Ctx = createContext<(t: Omit<ToastMsg, 'id'>) => void>(() => {})

export function useToast() {
  return useContext(Ctx)
}

/** One quiet toast at the bottom centre. Four seconds, then gone; eight when it offers a way back (Undo). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([])
  const push = useCallback((t: Omit<ToastMsg, 'id'>) => {
    const id = Date.now() + Math.random()
    setItems((xs) => [...xs.slice(-2), { ...t, id }])
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), t.action ? 8000 : 4000)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2">
        {items.map((t) => (
          <div key={t.id} className="material-panel animate-scale-in pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2.5 text-footnote">
            <Icon name={t.tone === 'ok' ? 'check' : 'warning'} size={15} className={t.tone === 'ok' ? 'text-healthy' : 'text-critical'} />
            <span>{t.text}</span>
            {t.action && (
              <button className="font-medium text-accent" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

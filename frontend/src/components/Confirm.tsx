import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from './ui/Button'
import { Modal, useOverlayClose } from './ui/Overlay'

interface Ask {
  title: string
  /** what is lost, in one sentence */
  message?: string
  /** the word on the button that does it, such as "Delete" */
  action: string
  /** true when nothing is lost, such as a move: the button is the calm blue one, not the red one */
  safe?: boolean
}

const Ctx = createContext<(ask: Ask) => Promise<boolean>>(() => Promise.resolve(false))

/** Ask before something that cannot be undone, or that readers will notice at once. Resolves true only when the person presses the action. */
export function useConfirm() {
  return useContext(Ctx)
}

/** One calm sheet in the portal's own look, instead of the browser's dialog. Cancel is the safe default. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const answer = useRef<(yes: boolean) => void>(() => {})

  const confirm = useCallback((a: Ask) => new Promise<boolean>((resolve) => {
    answer.current = resolve
    setAsk(a)
  }), [])

  const done = (yes: boolean) => {
    answer.current(yes)
    answer.current = () => {}
  }

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {ask && (
        <Modal raised width="max-w-sm" onClose={() => { done(false); setAsk(null) }}>
          <Body ask={ask} onYes={() => done(true)} />
        </Modal>
      )}
    </Ctx.Provider>
  )
}

function Body({ ask, onYes }: { ask: Ask; onYes: () => void }) {
  const close = useOverlayClose()
  return (
    <div className="p-6">
      <h2 className="text-[17px] font-semibold tracking-tight">{ask.title}</h2>
      {ask.message && <p className="mt-1.5 text-footnote text-secondary">{ask.message}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button autoFocus onClick={close}>Cancel</Button>
        <Button variant={ask.safe ? 'primary' : 'danger'} onClick={() => { onYes(); close() }}>{ask.action}</Button>
      </div>
    </div>
  )
}

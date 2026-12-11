import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConfirm } from '../components/Confirm'
import { LiveBlock } from '../components/LiveBlock'
import { Icon } from '../components/ui/Icons'
import { Drawer, Modal, useOverlayClose } from '../components/ui/Overlay'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { blockLabel, blockWords } from '../lib/pageDiff'
import { isTypedTable } from '../lib/typedTable'
import type { Block, SharedBlock } from '../types'

/** What can be shared: blocks made of words. A live view stays on its own page. */
export function canShare(b: Block): boolean {
  if (b.query) return false
  if (isTypedTable(b)) return true
  return (b.type === 'prose' || b.type === 'callout' || b.type === 'diagram') && !!b.markdown?.trim()
}

const usedOn = (s: SharedBlock) => (s.usedOn.length === 0 ? 'Not on any page yet' : `On ${s.usedOn.length} ${s.usedOn.length === 1 ? 'page' : 'pages'}`)

/** A shared block on the canvas: shown as readers see it, with a line that says it lives on other pages too. */
export function SharedCanvas({ shared, selected, onSelect, onEdit }: {
  shared?: SharedBlock
  selected: boolean
  onSelect: () => void
  onEdit: () => void
}) {
  if (!shared)
    return (
      <div onClick={onSelect} className={cx('-mx-3 rounded-xl px-3 py-3', selected && 'ring-2 ring-accent')}>
        <div className="rounded-lg border border-dashed border-stroke px-4 py-4 text-footnote text-tertiary">
          This shared block was deleted. Readers see nothing here; delete this block to tidy up.
        </div>
      </div>
    )
  return (
    <div data-shared-block={shared.id} onClick={onSelect}
      className={cx('relative -mx-3 cursor-pointer rounded-xl px-3 pt-2 pb-3 transition', selected ? 'ring-2 ring-accent' : 'hover:ring-1 hover:ring-stroke')}>
      <div className="mb-2 flex items-center gap-2 text-caption text-tertiary">
        <Icon name="repeat" size={13} className="text-accent" />
        <span className="font-medium text-secondary">Shared block</span>
        <span>· {usedOn(shared).toLowerCase()}</span>
        <button onClick={(e) => { e.stopPropagation(); onEdit() }} className="ml-auto rounded-full px-2.5 py-0.5 font-medium text-accent hover:bg-accent-tint" data-edit-shared>
          Edit on every page
        </button>
      </div>
      <div className="pointer-events-none"><LiveBlock block={shared.block} vars={{}} bare /></div>
    </div>
  )
}

/** Choose a shared block to put on this page. */
export function SharedPicker({ blocks, onPick, onDeleted, onClose }: {
  blocks: SharedBlock[]
  onPick: (s: SharedBlock) => void
  onDeleted: () => void
  onClose: () => void
}) {
  const confirm = useConfirm()
  const [error, setError] = useState<string>()
  const remove = async (s: SharedBlock) => {
    if (!(await confirm({ title: `Delete the shared block “${s.name}”?`, message: 'No page shows it, so nothing a reader sees will change.', action: 'Delete' }))) return
    try {
      await api.deleteShared(s.id)
      onDeleted()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <Modal onClose={onClose} width="max-w-xl">
      <div data-shared-picker className="flex min-h-0 flex-col">
        <div className="border-b border-stroke-light px-6 pt-5 pb-4">
          <h2 className="text-title3 font-semibold">Add a shared block</h2>
          <p className="mt-1 text-footnote text-secondary">Written once, shown on every page that uses it. Change it in one place and every page follows.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {blocks.length === 0 && (
            <div className="px-3 py-8 text-center">
              <div className="text-[17px] font-semibold">No shared blocks yet</div>
              <p className="mx-auto mt-1 max-w-sm text-footnote text-secondary">Write a text, a callout, a table or a diagram on any page. Then open its menu and choose “Share across pages”.</p>
            </div>
          )}
          {blocks.map((s) => (
            <div key={s.id} className="group flex items-center gap-1 rounded-lg hover:bg-surface-secondary">
              <PickRow shared={s} onPick={onPick} />
              {s.usedOn.length === 0 && (
                <button onClick={() => remove(s)} aria-label={`Delete ${s.name}`} className="mr-2 rounded-full p-1.5 text-tertiary transition hover:bg-surface hover:text-critical focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100">
                  <Icon name="trash" size={14} />
                </button>
              )}
            </div>
          ))}
          {error && <p role="alert" className="px-3 py-2 text-footnote text-critical">{error}</p>}
        </div>
      </div>
    </Modal>
  )
}

function PickRow({ shared, onPick }: { shared: SharedBlock; onPick: (s: SharedBlock) => void }) {
  const close = useOverlayClose()
  const words = blockWords(shared.block).replace(/[#*_`>|\[\]]/g, '').replace(/\s+/g, ' ').trim()
  return (
    <button data-pick-shared={shared.id} onClick={() => { onPick(shared); close() }} className="flex min-w-0 flex-1 items-start gap-3 px-3 py-2.5 text-left">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-tint text-accent"><Icon name="repeat" size={15} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-footnote font-medium">{shared.name}</span>
        <span className="block truncate text-caption text-tertiary">{blockLabel(shared.block)} · {usedOn(shared).toLowerCase()}{words && words !== shared.name ? ` · ${words}` : ''}</span>
      </span>
    </button>
  )
}

/**
 * Change a shared block. Saving changes it on every page that shows it, at once: the pages are
 * not published again, because the block is not part of any one page.
 */
export function SharedEditor({ shared, renderBlock, onSaved, onClose }: {
  shared: SharedBlock
  /** the same in-place editor the canvas uses for this kind of block */
  renderBlock: (block: Block, onChange: (b: Block) => void) => React.ReactNode
  onSaved: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(shared.name)
  const [block, setBlock] = useState(shared.block)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const live = shared.usedOn.filter((p) => p.published)
  const dirty = name !== shared.name || JSON.stringify(block) !== JSON.stringify(shared.block)

  return (
    <Drawer onClose={onClose} width="max-w-2xl">
      <SharedEditorBody {...{ shared, name, setName, block, setBlock, busy, setBusy, error, setError, live, dirty, renderBlock, onSaved }} />
    </Drawer>
  )
}

function SharedEditorBody({ shared, name, setName, block, setBlock, busy, setBusy, error, setError, live, dirty, renderBlock, onSaved }: {
  shared: SharedBlock
  name: string
  setName: (n: string) => void
  block: Block
  setBlock: (b: Block) => void
  busy: boolean
  setBusy: (b: boolean) => void
  error?: string
  setError: (e?: string) => void
  live: SharedBlock['usedOn']
  dirty: boolean
  renderBlock: (block: Block, onChange: (b: Block) => void) => React.ReactNode
  onSaved: () => void
}) {
  const close = useOverlayClose()
  const save = async () => {
    setBusy(true)
    try {
      await api.updateShared(shared.id, block, name)
      onSaved()
      close()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <div data-shared-editor className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-stroke-light px-5">
        <span className="flex items-center gap-2 text-footnote font-semibold"><Icon name="repeat" size={14} className="text-accent" /> Shared block</span>
        <button onClick={close} className="rounded-full p-1 text-tertiary hover:bg-surface-secondary" aria-label="Close"><Icon name="close" size={16} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <label className="block">
          <span className="mb-1.5 block text-caption font-medium text-secondary">Name (only authors see it)</span>
          <input className="field w-full" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="mt-6 mb-1.5 text-caption font-medium text-secondary">What readers see</div>
        <div className="editor-block rounded-xl border border-stroke-light px-5 py-4">{renderBlock(block, setBlock)}</div>

        <div className="mt-8 text-footnote font-semibold">{shared.usedOn.length === 0 ? 'Not on any page yet' : 'Pages that show it'}</div>
        <ul className="mt-2 space-y-1">
          {shared.usedOn.map((p) => (
            <li key={p.pageId} className="text-footnote">
              <Link to={p.published ? `/s/${p.spaceSlug}/${p.slug}` : `/edit/${p.pageId}`} target="_blank" className="text-accent hover:underline">{p.title}</Link>
              {!p.published && <span className="text-tertiary"> · in a draft only</span>}
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="mt-4 text-footnote text-critical">{error}</p>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-stroke-light px-5 py-3.5">
        <span className="text-caption text-tertiary">
          {live.length > 0 ? `Readers of ${live.length} ${live.length === 1 ? 'page' : 'pages'} see the change as soon as you save.` : 'No published page shows it yet.'}
        </span>
        <div className="flex shrink-0 gap-2">
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !dirty || !name.trim()} data-save-shared>{busy ? 'Saving…' : 'Save on every page'}</button>
        </div>
      </div>
    </div>
  )
}

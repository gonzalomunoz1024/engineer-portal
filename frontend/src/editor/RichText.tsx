import Image from '@tiptap/extension-image'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { createLowlight } from 'lowlight'
import { LANGUAGES } from '../lib/highlight'
import { useEffect, useRef, useState } from 'react'
import { Icon, type IconName } from '../components/ui/Icons'
import { cx } from '../lib/cx'
import type { StartAs } from './inserts'
import { isImage, uploadImage } from './uploads'

// code is coloured while it is written, with the same languages and colours readers get
const lowlight = createLowlight(LANGUAGES)
lowlight.registerAlias({ bash: ['sh', 'shell', 'zsh'], javascript: ['js'], typescript: ['ts'], python: ['py'], yaml: ['yml'], xml: ['html'] })

/**
 * Text that edits right where it reads. Stored as markdown, so the reader, search and the
 * freshness guardian keep working unchanged. Select text for the formatting bar; drop or
 * paste an image to upload it.
 */
export function RichText({
  markdown,
  onChange,
  placeholder = 'Write something…',
  autoFocus,
  startAs,
  onError,
  className,
}: {
  markdown: string
  onChange: (md: string) => void
  placeholder?: string
  autoFocus?: boolean
  /** a new, empty block that should open as a list or a divider */
  startAs?: StartAs
  onError?: (message: string) => void
  className?: string
}) {
  const last = useRef(markdown)
  const editorRef = useRef<Editor | null>(null)

  const insertFiles = (files: File[], pos?: number) => {
    const imgs = files.filter(isImage)
    if (imgs.length === 0) return false
    imgs.forEach((f) =>
      uploadImage(f)
        .then((src) => {
          const ed = editorRef.current
          if (!ed) return
          const chain = ed.chain().focus()
          ;(pos !== undefined ? chain.insertContentAt(pos, { type: 'image', attrs: { src, alt: f.name.replace(/\.[^.]+$/, '') } })
            : chain.setImage({ src, alt: f.name.replace(/\.[^.]+$/, '') })).run()
        })
        .catch((e: Error) => onError?.(e.message)),
    )
    return true
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true }, codeBlock: false }),
      CodeBlockLowlight.configure({ lowlight }),
      Image,
      Placeholder.configure({ placeholder }),
      Markdown,
    ],
    content: markdown,
    contentType: 'markdown',
    autofocus: autoFocus ? 'end' : false,
    immediatelyRender: true,
    editorProps: {
      attributes: { class: cx('prose-portal no-focus-ring outline-none min-h-[1.6em]', className) },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? [])
        if (files.length === 0) return false
        event.preventDefault()
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        return insertFiles(files, pos)
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? [])
        if (files.length === 0) return false
        event.preventDefault()
        return insertFiles(files)
      },
    },
    onUpdate: ({ editor }) => {
      const md = editor.getMarkdown()
      last.current = md
      onChange(md)
    },
  })
  editorRef.current = editor

  // outside changes (undo of a whole block, a template) replace the text
  useEffect(() => {
    if (!editor || markdown === last.current) return
    last.current = markdown
    editor.commands.setContent(markdown, { contentType: 'markdown', emitUpdate: false })
  }, [editor, markdown])

  // A block added as "Numbered steps" opens as a list, ready for the first step. It waits one tick,
  // so the editor that is formatted is the one that stays (a development remount would otherwise
  // rebuild it from "1. ", which is no list yet).
  const started = useRef(false)
  useEffect(() => {
    if (!editor || !startAs || started.current) return
    const t = setTimeout(() => {
      const ed = editorRef.current
      if (!ed || ed.isDestroyed || started.current) return
      started.current = true
      const chain = ed.chain().focus()
      if (startAs === 'orderedList') chain.toggleOrderedList().run()
      else if (startAs === 'bulletList') chain.toggleBulletList().run()
      else chain.setHorizontalRule().run()
    }, 0)
    return () => clearTimeout(t)
  }, [editor, startAs])

  if (!editor) return null
  return (
    <>
      <BubbleMenu editor={editor} options={{ placement: 'top' }} shouldShow={({ editor: e, state }) => !state.selection.empty && !e.isActive('image')}>
        <FormatBar editor={editor} />
      </BubbleMenu>
      <EditorContent editor={editor} />
    </>
  )
}

function FormatBar({ editor }: { editor: Editor }) {
  // Re-render on every selection change so the active states are current.
  useEditorState({ editor, selector: ({ transactionNumber }) => transactionNumber })
  // the link field replaces the buttons in place, so the selection never leaves the eye
  const [link, setLink] = useState<string | null>(null)

  const applyLink = () => {
    const typed = (link ?? '').trim()
    setLink(null)
    if (!typed) return void editor.chain().focus().run()
    // "docs.example.com" is a link too; a path or an anchor is left as typed
    const href = /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(typed) ? typed : `https://${typed}`
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }

  if (link !== null) {
    return (
      <div className="material-panel flex items-center gap-1 rounded-full py-1 pr-1 pl-3.5 shadow-lg">
        <Icon name="link" size={14} className="text-tertiary" />
        <input
          autoFocus
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              applyLink()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setLink(null)
              editor.chain().focus().run()
            }
          }}
          placeholder="Paste or type a link"
          aria-label="Link address"
          className="no-focus-ring w-56 bg-transparent py-1 text-footnote outline-none placeholder:text-tertiary"
        />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={applyLink} aria-label="Add link"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white">
          <Icon name="check" size={15} />
        </button>
      </div>
    )
  }

  const items: { icon: IconName; label: string; active: boolean; run: () => void }[] = [
    { icon: 'bold', label: 'Bold', active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
    { icon: 'italic', label: 'Italic', active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
    {
      icon: 'link',
      label: editor.isActive('link') ? 'Remove link' : 'Link',
      active: editor.isActive('link'),
      run: () => {
        if (editor.isActive('link')) return editor.chain().focus().unsetLink().run()
        setLink('')
      },
    },
    { icon: 'heading', label: 'Heading', active: editor.isActive('heading', { level: 2 }), run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { icon: 'list', label: 'Bulleted list', active: editor.isActive('bulletList'), run: () => editor.chain().focus().toggleBulletList().run() },
    { icon: 'list-ordered', label: 'Numbered steps', active: editor.isActive('orderedList'), run: () => editor.chain().focus().toggleOrderedList().run() },
    { icon: 'quote', label: 'Quote', active: editor.isActive('blockquote'), run: () => editor.chain().focus().toggleBlockquote().run() },
    { icon: 'command', label: 'Code', active: editor.isActive('code'), run: () => editor.chain().focus().toggleCode().run() },
  ]
  return (
    <div className="material-panel flex items-center gap-0.5 rounded-full p-1 shadow-lg">
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          title={it.label}
          aria-label={it.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={it.run}
          className={cx('flex h-8 w-8 items-center justify-center rounded-full transition', it.active ? 'bg-accent text-white' : 'text-secondary hover:bg-surface-secondary hover:text-primary')}
        >
          <Icon name={it.icon} size={15} />
        </button>
      ))}
    </div>
  )
}

import Image from '@tiptap/extension-image'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef } from 'react'
import { Icon, type IconName } from '../components/ui/Icons'
import { cx } from '../lib/cx'
import { isImage, uploadImage } from './uploads'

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
  onError,
  className,
}: {
  markdown: string
  onChange: (md: string) => void
  placeholder?: string
  autoFocus?: boolean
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
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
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
  const items: { icon: IconName; label: string; active: boolean; run: () => void }[] = [
    { icon: 'bold', label: 'Bold', active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
    { icon: 'italic', label: 'Italic', active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
    {
      icon: 'link',
      label: 'Link',
      active: editor.isActive('link'),
      run: () => {
        if (editor.isActive('link')) return editor.chain().focus().unsetLink().run()
        const url = window.prompt('Link to', 'https://')
        if (url && url !== 'https://') editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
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

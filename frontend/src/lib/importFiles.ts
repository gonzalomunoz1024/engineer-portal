/**
 * Sorting out what was dropped on the import screen: which files are documents, which are the
 * pictures that sat next to them, and which picture a document means by "../img/flow.png".
 */

export type FileKind = 'markdown' | 'html' | 'image' | 'other'

export interface Dropped {
  file: File
  /** where it sat in what was dropped, such as docs/guides/intro.md; just the name for a single file */
  path: string
}

export function kindOf(name: string, type = ''): FileKind {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''
  if (['md', 'markdown', 'mdown', 'mkd', 'mdx', 'txt'].includes(ext)) return 'markdown'
  if (['html', 'htm'].includes(ext)) return 'html'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext) || /^image\/(png|jpe?g|gif|webp)$/.test(type)) return 'image'
  return 'other'
}

/** One spelling for a path, so "Docs/./img/../img/A.png" and "docs/img/a.png" are the same file. */
export function normPath(path: string): string {
  const out: string[] = []
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return out.join('/').toLowerCase()
}

/** Where a link or picture address written inside a document points, as a path among the dropped files. */
export function resolvePath(docPath: string, href: string): string {
  let target = href.split(/[?#]/)[0]
  try {
    target = decodeURIComponent(target)
  } catch {
    /* a stray % sign: use it as written */
  }
  if (target.startsWith('/')) return normPath(target)
  const dir = docPath.replace(/\\/g, '/').split('/').slice(0, -1).join('/')
  return normPath(`${dir}/${target}`)
}

const baseName = (path: string) => path.split('/').pop() ?? path

/**
 * The dropped picture a document means. The path is tried first; when the document was dropped
 * without its folders, a picture with the same file name is taken as long as there is only one.
 */
export function findByPath<T>(files: Map<string, T>, docPath: string, href: string): T | undefined {
  const exact = files.get(resolvePath(docPath, href))
  if (exact) return exact
  const name = baseName(resolvePath('', href))
  const same = [...files.entries()].filter(([p]) => baseName(p) === name)
  return same.length === 1 ? same[0][1] : undefined
}

/** Folders that never hold documentation, skipped when a whole folder is dropped. */
export const SKIPPED_FOLDERS = new Set(['.git', 'node_modules', '.github', '.idea', '.vscode', 'dist', 'build', 'target'])

/** Everything in a drop, folders walked. Call it inside the drop handler: the browser forgets the items once the handler returns. */
export function filesFromDrop(dt: DataTransfer, limit = 600): Promise<Dropped[]> {
  const entries = Array.from(dt.items ?? [])
    .map((i) => (typeof i.webkitGetAsEntry === 'function' ? i.webkitGetAsEntry() : null))
    .filter((e): e is FileSystemEntry => !!e)
  if (entries.length === 0) return Promise.resolve(Array.from(dt.files).map((file) => ({ file, path: file.name })))
  const out: Dropped[] = []
  const walk = async (entry: FileSystemEntry, prefix: string): Promise<void> => {
    if (out.length >= limit) return
    if (entry.isFile) {
      const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej))
      out.push({ file, path: prefix + entry.name })
    } else if (entry.isDirectory && !SKIPPED_FOLDERS.has(entry.name)) {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      // a folder is read in batches until an empty one says it is done
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej))
        if (batch.length === 0) break
        for (const e of batch) await walk(e, `${prefix}${entry.name}/`)
      }
    }
  }
  return entries.reduce((p, e) => p.then(() => walk(e, '')), Promise.resolve()).then(() => out)
}

/** Files from the system picker. A chosen folder gives each file its path inside it. */
export function filesFromPicker(list: FileList | null): Dropped[] {
  return Array.from(list ?? [])
    .map((file) => ({ file, path: file.webkitRelativePath || file.name }))
    .filter((d) => !d.path.split('/').some((part) => SKIPPED_FOLDERS.has(part)))
}

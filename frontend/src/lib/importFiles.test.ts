import { describe, expect, it } from 'vitest'
import { findByPath, kindOf, normPath, resolvePath } from './importFiles'

describe('files dropped on the import screen', () => {
  it('knows documents from pictures from everything else', () => {
    expect(kindOf('README.md')).toBe('markdown')
    expect(kindOf('notes.TXT')).toBe('markdown')
    expect(kindOf('On-call_123.html')).toBe('html')
    expect(kindOf('flow.PNG')).toBe('image')
    expect(kindOf('pasted', 'image/jpeg')).toBe('image')
    expect(kindOf('plan.docx')).toBe('other')
    expect(kindOf('diagram.svg', 'image/svg+xml')).toBe('other')
  })

  it('spells a path one way', () => {
    expect(normPath('Docs/./img/../img/A.png')).toBe('docs/img/a.png')
    expect(normPath('docs\\guide\\intro.md')).toBe('docs/guide/intro.md')
  })

  it('finds what a document points at, from where the document sits', () => {
    expect(resolvePath('docs/guide/intro.md', './img/flow.png')).toBe('docs/guide/img/flow.png')
    expect(resolvePath('docs/guide/intro.md', '../assets/My%20Flow.png?raw=true')).toBe('docs/assets/my flow.png')
    expect(resolvePath('intro.md', 'sandbox.md#runs')).toBe('sandbox.md')
    expect(resolvePath('docs/guide/intro.md', '/docs/logo.png')).toBe('docs/logo.png')
  })

  it('matches a picture by its path, or by its name when it was dropped without folders', () => {
    const files = new Map([['docs/img/flow.png', 'A'], ['logo.png', 'B'], ['a/icon.png', 'C'], ['b/icon.png', 'D']])
    expect(findByPath(files, 'docs/intro.md', 'img/flow.png')).toBe('A')
    expect(findByPath(files, 'docs/intro.md', '../assets/logo.png')).toBe('B')
    expect(findByPath(files, 'docs/intro.md', 'icon.png')).toBeUndefined()
    expect(findByPath(files, 'docs/intro.md', 'missing.png')).toBeUndefined()
  })
})

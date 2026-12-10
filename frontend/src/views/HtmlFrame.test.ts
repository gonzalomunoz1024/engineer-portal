import { describe, expect, it } from 'vitest'
import { htmlTitle } from './HtmlFrame'

describe('htmlTitle', () => {
  it('prefers <title>, then the first h1', () => {
    expect(htmlTitle('<html><head><title> Fleet  health </title></head><body><h1>Other</h1></body></html>')).toBe('Fleet health')
    expect(htmlTitle('<h1>Workflow <em>catalog</em></h1><p>x</p>')).toBe('Workflow catalog')
    expect(htmlTitle('<p>no title</p>')).toBe('')
  })
})

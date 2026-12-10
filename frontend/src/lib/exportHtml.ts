/**
 * "Download HTML": a self-contained snapshot of a page as readers see it right now, live data
 * included. Handy to send to someone without portal access, to attach to a ticket, or to give an
 * AI agent a starting point. HTML blocks are captured from inside their frames, without scripts.
 */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Ask one sandboxed HTML block for its current DOM. */
function snapshotFrame(frame: HTMLIFrameElement): Promise<string | null> {
  return new Promise((resolve) => {
    const win = frame.contentWindow
    if (!win) return resolve(null)
    const done = (v: string | null) => { window.removeEventListener('message', on); clearTimeout(t); resolve(v) }
    const on = (e: MessageEvent) => {
      if (e.source === win && e.data?.portal === 'snapshot' && typeof e.data.html === 'string') done(e.data.html)
    }
    const t = setTimeout(() => done(null), 1500)
    window.addEventListener('message', on)
    win.postMessage({ portal: 'snapshot' }, '*')
  })
}

function allCss(): string {
  return Array.from(document.styleSheets)
    .map((sheet) => {
      try {
        return Array.from(sheet.cssRules).map((r) => r.cssText).join('\n')
      } catch {
        return '' // a cross-origin sheet; the page still reads fine without it
      }
    })
    .join('\n')
}

export async function pageToHtml(root: HTMLElement, title: string, liveUrl: string): Promise<string> {
  const frames = Array.from(root.querySelectorAll('iframe'))
  const shots = await Promise.all(frames.map(snapshotFrame))

  const clone = root.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-export="skip"], button, script').forEach((el) => el.remove())
  clone.querySelectorAll('iframe').forEach((f, i) => {
    const out = document.createElement('iframe')
    out.setAttribute('srcdoc', shots[i] ?? '<p style="font:14px system-ui;color:#888">This part is interactive. Open the live page to see it.</p>')
    out.setAttribute('sandbox', '')
    out.setAttribute('style', `display:block;width:100%;border:0;height:${frames[i].style.height || '200px'}`)
    out.setAttribute('title', f.getAttribute('title') ?? '')
    f.replaceWith(out)
  })
  clone.querySelectorAll<HTMLElement>('[src], [href]').forEach((el) => {
    for (const attr of ['src', 'href']) {
      const v = el.getAttribute(attr)
      if (v && !/^(https?:|data:|mailto:|#)/i.test(v)) el.setAttribute(attr, new URL(v, window.location.origin).href)
    }
  })

  const when = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  return `<!doctype html>
<html lang="en" class="${esc(document.documentElement.className)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${allCss()}</style>
</head>
<body class="bg-surface text-primary">
<main style="max-width:760px;margin:56px auto;padding:0 24px">
${clone.outerHTML}
<p class="text-footnote text-tertiary" style="margin-top:64px">Snapshot from the Engineering Portal, ${esc(when)}. Live page: <a class="text-accent" href="${esc(liveUrl)}">${esc(liveUrl)}</a></p>
</main>
</body>
</html>
`
}

export function download(name: string, text: string, type = 'text/html') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Waits until the page's live views have loaded (no skeletons), or gives up after a few seconds. */
export async function settled(root: HTMLElement, ms = 6000) {
  const start = Date.now()
  while (root.querySelector('.skeleton') && Date.now() - start < ms) await new Promise((r) => setTimeout(r, 200))
  // HTML blocks load their own data inside the frame; give them a moment too
  await new Promise((r) => setTimeout(r, root.querySelector('iframe') ? 1500 : 400))
}

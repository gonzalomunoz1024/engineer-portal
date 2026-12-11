/*
 * Runs inside the frame of every HTML page. Plain script, no dependencies: it is put into the
 * frame as text (see HtmlFrame.tsx), so it must not import anything. The reader's values and
 * the theme are filled in, where the two placeholders stand, when the frame is built.
 *
 * It gives the page `portal` (live data and the portal's own features) and then makes plain HTML
 * behave like a portal page: code is coloured, Mermaid text is drawn, glossary words explain
 * themselves, shared blocks are filled in, and links to portal pages open in the portal.
 */
(function () {
  var n = 0, wait = {}, terms = null, byId = {}, matcher = null, claimed = {}, card = null, timer = 0
  function ask(kind, m) {
    return new Promise(function (ok, fail) { var id = ++n; wait[id] = [ok, fail]; m.portal = kind; m.id = id; parent.postMessage(m, '*') })
  }
  window.portal = {
    vars: __VARS__,
    theme: __THEME__,
    get: function (connection, path, params) { return ask('get', { connection: String(connection), path: String(path || ''), params: params || {} }) },
    reference: function (connection) { return ask('reference', { connection: String(connection) }) },
    shared: function (id) { return ask('shared', { shared: String(id) }) },
    glossary: function () { return terms || (terms = ask('glossary', {})) },
    open: function (to) { parent.postMessage({ portal: 'open', to: String(to) }, '*') },
    enhance: function (root) { enhance(root || document.body) },
  }
  addEventListener('message', function (e) {
    var m = e.data
    if (m && m.portal === 'snapshot') {
      var d = document.documentElement.cloneNode(true)
      ;[].forEach.call(d.querySelectorAll('script,.term-card'), function (s) { s.remove() })
      parent.postMessage({ portal: 'snapshot', html: '<!doctype html>' + d.outerHTML }, '*')
      return
    }
    if (!m || m.portal !== 'data' || !wait[m.id]) return
    var w = wait[m.id]
    delete wait[m.id]
    m.ok ? w[0](m.body) : w[1](new Error(m.error || 'The request failed'))
  })
  var last = 0
  function size() {
    var h = Math.ceil(document.documentElement.getBoundingClientRect().height)
    if (h !== last) { last = h; parent.postMessage({ portal: 'height', h: h }, '*') }
  }
  addEventListener('load', size)
  if (window.ResizeObserver) new ResizeObserver(size).observe(document.documentElement)
  setTimeout(size, 50)

  // ---- plain HTML, made to behave like a portal page ------------------------------------------
  function each(root, selector, fn) { [].forEach.call(root.querySelectorAll(selector), fn) }
  function once(el) { if (el.getAttribute('data-portal-done')) return false; el.setAttribute('data-portal-done', '1'); return true }

  function enhance(root) {
    // Mermaid text becomes a drawing
    each(root, 'pre.mermaid, pre[data-mermaid], pre > code.language-mermaid', function (el) {
      var pre = el.tagName === 'PRE' ? el : el.parentNode
      if (!once(pre)) return
      ask('diagram', { source: el.textContent }).then(function (svg) {
        var d = document.createElement('div')
        d.className = 'diagram'
        d.innerHTML = svg
        pre.replaceWith(d)
      }, function (err) { pre.title = err.message })
    })
    // code that names its language is coloured
    each(root, 'pre > code[class*="language-"]', function (code) {
      if (/language-mermaid/.test(code.className) || code.classList.contains('hljs') || !once(code)) return
      var lang = (code.className.match(/language-([\w+#-]+)/) || [])[1]
      ask('highlight', { code: code.textContent, lang: lang }).then(function (html) { code.innerHTML = html; code.classList.add('hljs') }, function () {})
    })
    // a shared block: written once in the portal, shown wherever its id is named
    each(root, '[data-portal-shared]', function (el) {
      if (!once(el)) return
      ask('shared', { shared: el.getAttribute('data-portal-shared') }).then(function (s) { el.innerHTML = s.html; enhance(el) }, function () {})
    })
    mark(root)
  }

  // ---- glossary words -------------------------------------------------------------------------
  var SKIP = 'a, code, pre, h1, h2, h3, button, input, textarea, select, script, style, svg, .term, .term-card, .diagram, [data-no-terms]'
  function build(list) {
    var loose = {}, exact = {}, names = []
    list.forEach(function (t) {
      byId[t.id] = t
      ;[t.term].concat(t.aliases || []).forEach(function (raw) {
        var name = String(raw || '').trim()
        if (!name) return
        // a word in capitals (OPA) matches only as written, so "it" is never "IT"
        if (/^[A-Z0-9]{2,6}$/.test(name)) { if (!exact[name]) exact[name] = t } else if (!loose[name.toLowerCase()]) loose[name.toLowerCase()] = t
        names.push(name)
      })
    })
    if (!names.length) return null
    names.sort(function (a, b) { return b.length - a.length })
    var alt = names.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') })
    return { re: new RegExp('(?<![\\p{L}\\p{N}_])(?:' + alt.join('|') + ')(?![\\p{L}\\p{N}_])', 'giu'), loose: loose, exact: exact }
  }
  function find(text) {
    var hit
    matcher.re.lastIndex = 0
    while ((hit = matcher.re.exec(text))) {
      var word = hit[0], t = matcher.exact[word] || matcher.loose[word.toLowerCase().replace(/\s+/g, ' ')]
      if (t && !claimed[t.id]) return { index: hit.index, length: word.length, term: t }
      matcher.re.lastIndex = hit.index + 1
    }
    return null
  }
  /** Underlines each glossary word the first time the page uses it. */
  function mark(root) {
    portal.glossary().then(function (list) {
      if (!matcher) matcher = build(list || [])
      if (!matcher) return
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function (t) { return t.parentElement && t.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT },
      })
      var texts = [], t
      while ((t = walker.nextNode())) texts.push(t)
      texts.forEach(function (node) {
        var hit
        while ((hit = find(node.data))) {
          var word = node.splitText(hit.index), rest = word.splitText(hit.length), s = document.createElement('span')
          s.className = 'term'
          s.tabIndex = 0
          s.setAttribute('role', 'button')
          s.setAttribute('data-term', hit.term.id)
          s.setAttribute('aria-label', word.data + ': what it means')
          word.replaceWith(s)
          s.appendChild(word)
          claimed[hit.term.id] = 1
          node = rest
        }
      })
    }, function () {})
  }
  function hide() { clearTimeout(timer); if (card) { card.remove(); card = null } }
  function hideSoon() { clearTimeout(timer); timer = setTimeout(hide, 180) }
  function show(el) {
    var t = byId[el.getAttribute('data-term')]
    if (!t) return
    hide()
    card = document.createElement('div')
    card.className = 'term-card'
    card.setAttribute('role', 'tooltip')
    var name = document.createElement('strong'), meaning = document.createElement('p'), row = document.createElement('div')
    name.textContent = t.term
    meaning.textContent = t.meaning
    if (t.link) { var more = document.createElement('a'); more.href = t.link; more.textContent = 'Read more'; row.appendChild(more) }
    var all = document.createElement('a')
    all.href = '/glossary#' + encodeURIComponent(t.id)
    all.textContent = 'Glossary'
    all.className = 'quiet'
    row.appendChild(all)
    card.appendChild(name); card.appendChild(meaning); card.appendChild(row)
    card.onmouseenter = function () { clearTimeout(timer) }
    card.onmouseleave = hideSoon
    document.body.appendChild(card)
    var r = el.getBoundingClientRect(), page = document.documentElement, wide = Math.min(320, page.clientWidth - 16)
    card.style.width = wide + 'px'
    card.style.left = Math.max(8, Math.min(r.left + scrollX, page.clientWidth - wide - 8)) + 'px'
    // below the word when the frame has room there, otherwise above it: the frame is as tall as the page
    var below = r.bottom + scrollY + 8, tall = card.offsetHeight
    card.style.top = (below + tall + 8 > page.getBoundingClientRect().height && r.top + scrollY - tall - 8 >= 0 ? r.top + scrollY - tall - 8 : below) + 'px'
  }
  function termAt(e) { return e.target && e.target.closest ? e.target.closest('.term') : null }
  addEventListener('mouseover', function (e) { var el = termAt(e); if (el) { clearTimeout(timer); timer = setTimeout(function () { show(el) }, 150) } })
  addEventListener('mouseout', function (e) { if (termAt(e)) hideSoon() })
  addEventListener('focusin', function (e) { var el = termAt(e); if (el) show(el) })
  addEventListener('focusout', function (e) { if (termAt(e)) hideSoon() })
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape') hide()
    var el = termAt(e)
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(el) }
  })

  // ---- links to portal pages open in the portal ----------------------------------------------
  addEventListener('click', function (e) {
    var el = termAt(e)
    if (el) return show(el)
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return
    var href = a.getAttribute('href')
    if (/^\/(?!\/)/.test(href)) { e.preventDefault(); portal.open(href) }
  })

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', function () { enhance(document.body) })
  else enhance(document.body)
})()

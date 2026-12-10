package com.engineerportal.composer;

import com.engineerportal.connections.Operation;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import tools.jackson.databind.json.JsonMapper;

/**
 * Builds an HTML page without Devin (demo mode, or no Devin key): picks the API operation that best
 * matches the request, reads the shape of a real response, and writes a calm page that loads the
 * data live through {@code portal.get}: a few numbers, then a table with the items that need a
 * look first. Devin, when configured, gets the same request and the skill instead.
 */
final class LocalHtmlDrafter {

    private static final Set<String> STOP = Set.of("a", "an", "the", "of", "and", "or", "to", "for", "with", "that",
            "show", "shows", "list", "every", "all", "each", "page", "me", "my", "our", "is", "are", "in", "on", "it",
            "which", "what", "how", "first", "ones", "need", "look", "their", "its", "by", "from");
    private static final List<String> NAME_KEYS = List.of("name", "title", "id", "key", "component", "resource");
    private static final List<String> STATUS_KEYS = List.of("status", "state", "health", "result", "decision", "level");

    private LocalHtmlDrafter() {}

    /** The GET operation whose path and summary share the most words with the request. */
    static Operation pick(String prompt, List<Operation> ops) {
        Set<String> words = words(prompt);
        return ops.stream()
                .filter(o -> "GET".equalsIgnoreCase(o.method()))
                .filter(o -> o.params() == null || o.params().stream().noneMatch(p -> p.required()))
                .filter(o -> !o.path().contains("openapi"))
                .max(Comparator.comparingInt((Operation o) -> score(words, o)).thenComparing(o -> -o.path().length()))
                .filter(o -> score(words, o) >= ENOUGH)
                .orElse(null);
    }

    /** One shared word in an operation's description is a coincidence, not a match. */
    private static final int ENOUGH = 2;

    /** A word in the path names the thing itself and counts most; the summary and tag count once each. */
    private static int score(Set<String> words, Operation o) {
        Set<String> path = words(o.path());
        Set<String> about = words((o.summary() == null ? "" : o.summary()) + " " + (o.tag() == null ? "" : o.tag()));
        about.removeAll(path);
        int s = 0;
        for (String w : words) {
            for (String m : path) if (m.startsWith(w) || w.startsWith(m)) s += m.equals(w) ? 3 : 2;
            for (String m : about) if (m.equals(w)) s += 1;
        }
        return s;
    }

    private static Set<String> words(String text) {
        Set<String> out = new java.util.LinkedHashSet<>();
        for (String w : text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
            if (w.length() > 2 && !STOP.contains(w)) out.add(w.endsWith("s") && w.length() > 4 ? w.substring(0, w.length() - 1) : w);
        return out;
    }

    /** The page HTML. {@code sample} decides which fields to show; the page itself always loads live. */
    static String html(String prompt, String connectionId, Operation op, Object sample, JsonMapper json) {
        String title = LocalDrafter.titleFrom(prompt);
        if (op == null || sample == null) return empty(title);

        String listPath = "";
        Object list = sample;
        if (sample instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> e : m.entrySet())
                if (e.getValue() instanceof List<?>) { listPath = String.valueOf(e.getKey()); list = e.getValue(); break; }
        }
        if (!(list instanceof List<?> items) || items.isEmpty() || !(items.get(0) instanceof Map<?, ?> first)) return empty(title);

        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("connection", connectionId);
        cfg.put("path", op.path());
        cfg.put("list", listPath);
        String name = pickKey(first, NAME_KEYS, true);
        String status = pickKey(first, STATUS_KEYS, false);
        cfg.put("name", name);
        cfg.put("status", status);
        List<String> nums = new ArrayList<>();
        List<String> texts = new ArrayList<>();
        for (Map.Entry<?, ?> e : first.entrySet()) {
            String k = String.valueOf(e.getKey());
            if (k.equals(name) || k.equals(status)) continue;
            if (e.getValue() instanceof Number && nums.size() < 2) nums.add(k);
            else if (e.getValue() instanceof String && texts.size() < 2) texts.add(k);
        }
        List<String> cols = new ArrayList<>(texts);
        cols.addAll(nums);
        cfg.put("columns", cols);
        cfg.put("numbers", nums);
        cfg.put("label", op.summary() == null ? op.path() : op.summary());

        return TEMPLATE
                .replace("__TITLE__", esc(title))
                .replace("__CONFIG__", json.writeValueAsString(cfg).replace("</", "<\\/"));
    }

    private static String pickKey(Map<?, ?> row, List<String> prefer, boolean anyString) {
        for (String k : prefer) if (row.get(k) instanceof String) return k;
        if (anyString) for (Map.Entry<?, ?> e : row.entrySet()) if (e.getValue() instanceof String) return String.valueOf(e.getKey());
        return null;
    }

    private static String empty(String title) {
        return """
                <!doctype html>
                <html><head><title>%s</title></head>
                <body>
                  <p class="muted">Start here. Replace this with what readers need first.</p>
                  <h2>What this is</h2>
                  <p>One or two sentences.</p>
                  <h2>How to use it</h2>
                  <ol><li>First step</li><li>Second step</li></ol>
                </body></html>
                """.formatted(esc(title));
    }

    private static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static final String TEMPLATE = """
            <!doctype html>
            <html>
            <head>
              <title>__TITLE__</title>
              <style>
                .top { display: flex; gap: 40px; margin: 4px 0 28px; flex-wrap: wrap; }
                .tools { display: flex; gap: 8px; margin: 0 0 12px; }
                .tools input { flex: 1; }
                td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
                td:first-child { font-weight: 500; }
              </style>
            </head>
            <body>
              <div class="top" id="stats">
                <div><div class="stat"><span class="skeleton" style="display:inline-block;width:2ch"></span></div><div class="stat-label">Loading</div></div>
              </div>
              <div class="tools"><input id="q" placeholder="Filter" aria-label="Filter"></div>
              <table>
                <thead id="head"></thead>
                <tbody id="rows"><tr><td><div class="skeleton" style="height:18px"></div></td></tr></tbody>
              </table>
              <p class="small" id="note"></p>
              <script>
                const C = __CONFIG__
                const OK = ['healthy', 'active', 'ok', 'passing', 'pass', 'up', 'green', 'allowed', 'allow', 'success', 'succeeded', 'ready', 'running', 'compliant', 'resolved']
                const WARN = ['degraded', 'warning', 'warn', 'deprecated', 'pending', 'canary', 'slow', 'beta', 'expiring', 'in progress']
                const tone = (v) => { v = String(v ?? '').toLowerCase(); return OK.includes(v) ? 'ok' : WARN.includes(v) ? 'warn' : 'bad' }
                const rank = { bad: 0, warn: 1, ok: 2 }
                const human = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase())
                const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
                const stat = (n, label) => { const d = el('div'); d.append(el('div', 'stat', String(n)), el('div', 'stat-label', label)); return d }
                let items = []

                function draw() {
                  const q = document.getElementById('q').value.trim().toLowerCase()
                  const rows = document.getElementById('rows')
                  rows.replaceChildren()
                  const shown = items.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q))
                  for (const r of shown) {
                    const tr = el('tr')
                    tr.append(el('td', null, r[C.name] ?? ''))
                    if (C.status) { const td = el('td'); td.append(el('span', 'pill ' + tone(r[C.status]), r[C.status] ?? '')); tr.append(td) }
                    for (const c of C.columns) tr.append(el('td', C.numbers.includes(c) ? 'num' : null, r[c] == null ? '' : String(r[c])))
                    rows.append(tr)
                  }
                  if (!shown.length) { const tr = el('tr'); const td = el('td', 'muted', 'Nothing matches.'); td.colSpan = 9; tr.append(td); rows.append(tr) }
                }

                portal.get(C.connection, C.path).then((data) => {
                  items = (C.list ? data[C.list] : data) || []
                  if (C.status) items.sort((a, b) => rank[tone(a[C.status])] - rank[tone(b[C.status])])
                  const stats = document.getElementById('stats')
                  stats.replaceChildren(stat(items.length, 'Total'))
                  if (C.status) {
                    const notOk = items.filter((r) => tone(r[C.status]) !== 'ok').length
                    stats.append(stat(items.length - notOk, 'Fine'), stat(notOk, 'Need a look'))
                  }
                  const head = el('tr')
                  head.append(el('th', null, human(C.name || 'Name')))
                  if (C.status) head.append(el('th', null, human(C.status)))
                  for (const c of C.columns) head.append(el('th', C.numbers.includes(c) ? 'num' : null, human(c)))
                  document.getElementById('head').replaceChildren(head)
                  document.getElementById('note').textContent = 'Live: ' + C.label + (C.status ? '. Items that need a look come first.' : '.')
                  draw()
                }).catch((err) => {
                  document.getElementById('rows').replaceChildren()
                  document.getElementById('stats').replaceChildren(el('p', 'callout bad', 'Could not load the data: ' + err.message))
                })
                document.getElementById('q').addEventListener('input', draw)
              </script>
            </body>
            </html>
            """;
}

---
name: engineering-portal-page
description: Build an HTML page or widget for the Engineering Portal that matches its look and shows live data from the portal's APIs. Use when someone asks for a portal page, dashboard, or doc section as HTML.
---

# Build a page for the Engineering Portal

You are building one page (or one part of a page) for an engineering documentation portal.
A person will drop the file you make into the portal, so it must work with no edits.

## What to hand back

- **One self-contained `.html` file.** Put CSS in a `<style>` tag and JavaScript in a `<script>` tag.
- **No outside files.** No CDNs, web fonts, frameworks, or external images. The page runs in a
  locked-down frame that blocks them.
- **No page title or summary at the top.** The portal shows the title and summary above your HTML.
  Start with the content. Put the title you suggest in `<title>`; the portal uses it when the page is created.
- Keep it under about 200 KB.

## How it must look

The portal is calm and minimal, in the spirit of Apple's design. The person reading should never
have to think about how to read it.

- **Lead with the answer.** The first thing on the page is what most readers came for.
- **One idea per section.** A short `h2`, one or two sentences, then the thing itself.
- **Plain words.** Short sentences. Name buttons and screens exactly as the product does.
- **Whitespace over lines.** Group with space first, a `.card` second, borders last.
- **One accent color.** Use `var(--accent)` for links and the one main action. Status colors only mean status.
- **No decoration.** No gradients, emoji icons, heavy shadows, or ALL CAPS headings.
- **Works in light and dark.** Never write a color, font or radius by value. Use the variables below.

### Styles you get for free

Plain HTML already looks right: `h1`–`h3`, `p`, `a`, `ul`, `ol`, `table`, `code`, `pre`, `hr`,
`img`, `button`, `input`, `select` and `textarea` are styled by the portal. Write semantic HTML
first and add CSS only for layout.

Variables (they follow the reader's light or dark setting):

| Variable | Use it for |
| --- | --- |
| `--text`, `--text-2`, `--text-3` | Main text, secondary text, quiet labels |
| `--surface`, `--surface-2` | Card background, subtle fill (code, skeletons) |
| `--line`, `--line-light` | Borders and dividers |
| `--accent`, `--accent-tint` | Links and the main action, its soft background |
| `--ok`, `--ok-bg` | Healthy, done, allowed |
| `--warn`, `--warn-bg` | Needs attention, deprecated |
| `--bad`, `--bad-bg` | Failed, denied, broken |
| `--note-bg` | Neutral highlight |
| `--radius`, `--radius-lg` | Corner radius for small things, cards |
| `--shadow` | The only shadow to use, on cards |
| `--font`, `--mono` | Text and code fonts |

Helper classes:

| Class | What it is |
| --- | --- |
| `.card` | A rounded panel with padding |
| `.grid` | Responsive columns of cards (min 200 px each) |
| `.row` | A horizontal group that wraps |
| `.muted`, `.small` | Secondary text, small quiet text |
| `.pill` + `.ok` / `.warn` / `.bad` | A status label with a dot, for example `<span class="pill ok">active</span>` |
| `.stat` + `.stat-label` | A big number and its label |
| `.button`, `.button.primary` | A link or button styled as a button (also `button.primary`) |
| `.skeleton` | A pulsing placeholder while data loads |
| `.callout` + `.ok` / `.warn` / `.bad` | A highlighted note |

## Live data

The page can read live data from the APIs listed below through `portal.get`. The portal calls the
API on the server, adds the credentials, and hands back the JSON. Never put a URL, token, or
password in the page.

```js
// portal.get(connectionId, path, params?) -> Promise of the parsed JSON body
const workflows = await portal.get('demo-platform', '/workflows', { status: 'active' })

// Values readers chose in the page's inputs, such as an environment
portal.vars.env   // "prod"

// Paths and params may use {{name}} to fill in a reader input
await portal.get('demo-platform', '/requests/{{requestId}}')
```

- Only `GET` is allowed. Pages read; they never change anything.
- `portal.get` rejects with an `Error` whose message is safe to show.
- Always show a `.skeleton` while loading and a calm one-line message if a call fails.
- Render with `textContent` or escape values before using `innerHTML`; API data is untrusted.
- The frame resizes itself to fit your content. Don't use fixed heights or `position: fixed`.

## A complete example

```html
<!doctype html>
<html>
<head>
  <title>Workflows at a glance</title>
  <style>
    .top { display: flex; gap: 32px; margin-bottom: 28px; }
  </style>
</head>
<body>
  <div class="top">
    <div><div class="stat" id="total"><span class="skeleton" style="display:inline-block;width:3ch"></span></div><div class="stat-label">Workflows</div></div>
    <div><div class="stat" id="deprecated">–</div><div class="stat-label">Deprecated</div></div>
  </div>

  <h2>Every workflow</h2>
  <p class="muted">Straight from the workflow registry. Deprecated ones are marked.</p>
  <div class="grid" id="list"></div>

  <script>
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }

    portal.get('demo-platform', '/workflows').then((data) => {
      const items = Array.isArray(data) ? data : data.items || []
      document.getElementById('total').textContent = items.length
      document.getElementById('deprecated').textContent = items.filter((w) => w.status === 'deprecated').length
      const list = document.getElementById('list')
      for (const w of items) {
        const card = el('div', 'card')
        card.append(el('div', null, w.name), el('span', 'pill ' + (w.status === 'active' ? 'ok' : 'warn'), w.status))
        list.append(card)
      }
    }).catch((err) => {
      document.getElementById('list').append(el('p', 'callout bad', 'Could not load workflows: ' + err.message))
    })
  </script>
</body>
</html>
```

## APIs you can call

These come from the portal right now. Use the connection id as the first argument to `portal.get`.

{{apis}}

## Before you hand it back

- [ ] One `.html` file, nothing loaded from outside.
- [ ] No title at the top; the suggested title is in `<title>`.
- [ ] Only variables for colors, fonts and radii; it reads well in light and dark.
- [ ] Every `portal.get` has a loading state and a failure message.
- [ ] A reader gets the answer in the first screen without scrolling.

Tell the person: "In the portal, choose **New page**, then **Build with an AI agent**, and drop this file in."
To add it to an existing page instead: open the page, press **+**, choose **HTML**, and drop the file.

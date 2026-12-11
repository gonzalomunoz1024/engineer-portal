---
name: engineering-portal-page
description: Build an HTML page or widget for the Engineering Portal that matches its look, shows live data from the portal's APIs, and uses the portal's own features (coloured code, diagrams, glossary words, shared blocks, tags, links between pages). Use when someone asks for a portal page, dashboard, or doc section as HTML.
---

# Build a page for the Engineering Portal

You are building one page (or one part of a page) for an engineering documentation portal.
A person will drop the file you make into the portal, so it must work with no edits.

## What to hand back

- **One self-contained `.html` file.** Put CSS in a `<style>` tag and JavaScript in a `<script>` tag.
- **No outside files.** No CDNs, web fonts, frameworks, or external images. The page runs in a
  locked-down frame that blocks them.
- **No page title or summary at the top.** The portal shows the title and summary above your HTML.
  Start with the content. Say what the page is in its `<head>`, and the portal uses it when the page is created:

  ```html
  <title>Workflows at a glance</title>
  <meta name="description" content="One sentence readers see under the title.">
  <meta name="keywords" content="workflows, how-to">
  ```

  The keywords become the page's tags (see "Tags" below).
- Keep it under about 200 KB.

## What the portal already does around your page

Do not build any of these into the HTML. Every page gets them from the portal:

- The title, the summary, the owner, the review date and the "was this helpful" row.
- A star so a reader can keep the page in their favourites, and their recently viewed list.
- Version history: each publish is a version an author can compare and bring back.
- A preview link, so a reviewer can read the draft before it is published.
- Old addresses keep working when the page is renamed or moved to another product.
- The page can be a step of an onboarding path; the portal shows the step and the way to the next one.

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

## What plain HTML gets for free

Write the HTML below and the portal does the rest when the page loads. If your script adds such
HTML later (after a `portal.get`, say), call `portal.enhance(element)` on what you added.

### Coloured code

Name the language and the code is coloured in the portal's palette, in light and dark:

```html
<pre><code class="language-rego">package guardrails.s3

deny contains msg if { not input.encrypted; msg := "Turn on encryption" }</code></pre>
```

Languages: bash, csharp, css, diff, dockerfile, go, graphql, http, ini, java, javascript, json,
kotlin, markdown, python, rego, rust, sql, typescript, xml (also html), yaml. Escape `<` and `&` in the code.

### Diagrams

Write Mermaid text in a `<pre class="mermaid">` and the portal draws it in its own colours. Never
draw a diagram with your own SVG, canvas or boxes made of CSS.

```html
<pre class="mermaid">
flowchart LR
  A[You ask for a resource] --> B{Guardrails pass?}
  B -- yes --> C[It is created]
  B -- no --> D[You see what to fix]
</pre>
```

Flowcharts, sequence diagrams, state diagrams, timelines, ER diagrams and Gantt charts work. Keep
a diagram to a dozen shapes or fewer, with labels of a few words.

### Words from the glossary

The portal underlines each glossary word the first time your page uses it and shows its meaning
when a reader points at it. So use the organisation's words exactly as the glossary writes them,
and do not explain them again. Put `data-no-terms` on an element whose words should be left alone.
`portal.glossary()` gives the list (`[{ term, aliases, meaning, link }]`) if the page needs it.

{{glossary}}

### Shared blocks

A shared block is written once in the portal and shown on many pages: a standard warning, a
contact table. When one says what you were about to write, show it instead of writing it again.
It stays up to date when someone changes it.

```html
<div data-portal-shared="the-id"></div>
```

{{shared}}

### Links to other pages

Link to a portal page by its address, starting with `/`. The link opens in the portal, and it
keeps working if that page is renamed or moved.

```html
<a href="/s/guardrails/build-suites">Build a suite</a>
```

Other addresses: `/glossary` (every word), `/paths` (onboarding paths), `/tags/how-to` (every page with a tag).
Pages you can link to now:

{{pages}}

### Tags

Tags gather pages about the same thing across products. Give the page two or three in
`<meta name="keywords">`: lower-case words, most useful first. Reuse a tag that exists before
inventing one.

{{tags}}

### An API's reference

`portal.reference(connectionId)` gives everything the API's OpenAPI document says, ready to draw:

```js
const ref = await portal.reference('demo-platform')
// ref.title, ref.version, ref.description
// ref.groups[] -> { name, description, operations[] }
// operation -> { method, path, summary, description, deprecated, params[], request, responses[] }
// params[] and the fields of request and responses -> { name, in, type, required, description, example }
```

For a page that is only the reference of one API, do not build HTML at all. Tell the person: in the
portal, open **Hub**, then **Connections**, and press **Make a reference page** on that API.

## A complete example

```html
<!doctype html>
<html>
<head>
  <title>Workflows at a glance</title>
  <meta name="description" content="Every workflow in the registry, and which ones are on their way out.">
  <meta name="keywords" content="workflows, reference">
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
- [ ] `<title>`, a one-sentence `<meta name="description">` and two or three tags in `<meta name="keywords">`.
- [ ] Only variables for colors, fonts and radii; it reads well in light and dark.
- [ ] Every `portal.get` has a loading state and a failure message.
- [ ] Code names its language; diagrams are Mermaid text; glossary words are used as the glossary writes them.
- [ ] Links to portal pages use their address (`/s/product/page`), taken from the list above.
- [ ] A reader gets the answer in the first screen without scrolling.

Tell the person: "In the portal, choose **New page**, then **Build with an AI agent**, and drop this file in."
To add it to an existing page instead: open the page, press **+**, choose **HTML**, and drop the file.

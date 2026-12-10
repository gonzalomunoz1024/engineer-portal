"""Builds the one-page scrollable demo from a check run: python3 e2e/demo.py e2e/out demo.html (needs Pillow)"""
import sys, json, glob, base64, io, html, re, datetime
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
results = json.load(open(src + '/results.json'))
passed = sum(1 for r in results if r['ok'])

# chapter, then (screenshot slug, title, caption) in reading order
CHAPTERS = [
    ('Find and read', 'What a reader gets.', [
        ('home', 'One home, organized by product', 'Search first, then every product with the team that owns it. One quiet way to add yours.'),
        ('search-snippet', 'Search that forgives', 'Words in any order, one typo forgiven, and the words around a match inside a page.'),
        ('reader-inputs-in-url', 'Pages that answer for you', 'Change an input and every view follows. The input lives in the link, so the link is the answer.'),
        ('cli-primer', 'A primer you run yourself', 'Commands for your system, filled in with your values. Copy, run, mark it done. Progress is kept.'),
        ('api-primer-send', 'A primer that calls the real API', 'Press Send. The response comes back on the page and feeds the next step.'),
    ]),
    ('Add your product', 'One step, then a page any way you like.', [
        ('add-product', 'A team adds its product', 'Name, what it does, who owns it, an icon.'),
        ('new-product', 'Its own home, ready for a first page', 'Blank or copied, described to Devin, or built by your own AI agent.'),
        ('new-page-sheet', 'One sheet for every way to start', 'Three ways on top. Below, every published page is a template, filtered by what it shows.'),
    ]),
    ('Write without code', 'The editor looks like the page.', [
        ('template-copy-in-editor', 'Copy a page that works', 'The template opens as your own draft. Nothing is published until you say so.'),
        ('editor-format-bar-link', 'Select text, format it', 'Bold, lists, and a link field that is part of the bar.'),
        ('editor-live-block-panel', 'Live data in three choices', 'Where it comes from, what to show, how to show it. The fields are chosen for you.'),
        ('editor-dragged', 'Drag to reorder', 'Grab a block by its grip and move it.'),
        ('published-page', 'Publish', 'The address comes from the title, the owner from the product, and a review date is set.'),
    ]),
    ('Or let an agent build it', 'Devin, or the agent you already use.', [
        ('describe-it', 'Describe it', 'One sentence. Choose a portal page anyone can edit, or one custom HTML page.'),
        ('describe-it-draft', 'Check it before it exists', 'The draft is live, from your real APIs, before the page is created.'),
        ('own-agent', 'Or use your own AI agent', 'Copy the prompt or the skill into Copilot or any agent.'),
        ('own-agent-preview', 'Drop its HTML back', 'Preview it live, then create the page.'),
        ('own-agent-page', 'It reads live data, safely', 'The page runs in a sandboxed frame and can only read.'),
    ]),
    ('For developers', 'The same portal, with the hood open.', [
        ('studio', 'API tools', 'Request, Data, View. Pick an operation, see the response, bind fields, preview.'),
        ('api-made-page', 'Everything by API', 'This page was created, written and published with four calls.'),
        ('product-with-pages', 'Six pages, six ways', 'Template, typed, Devin blocks, Devin HTML, own agent, API. They all live together.'),
    ]),
    ('Stay true', 'The guardian watches every live view.', [
        ('hub-drift', 'An API changed shape', 'The Hub lists the pages that need attention first, in plain words.'),
        ('reader-broken-view', 'Readers are told', 'The page says it is out of date instead of showing something wrong.'),
        ('hub-calm', 'And when nothing is wrong, it is quiet', 'No wall of green rows. One line.'),
        ('hub-products', 'Products and pages in one place', 'Every product with its pages. Edit one, add a page, or remove what is gone.'),
        ('hub-confirm-delete', 'Careful where it matters', 'Deleting asks first, in the portal\'s own look.'),
        ('hub-connections', 'Connections hold no secrets', 'A connection names an environment variable. The portal\'s own keys cannot be borrowed.'),
    ]),
    ('Everywhere', 'Phone and dark.', [
        ('phone-pages', 'On a phone', 'Every page of a product is one tap away.'),
        ('phone-search', 'Search in one tap', ''),
        ('dark-home', 'Dark', 'Follows the system, or your choice.'),
        ('dark-primer', 'Dark, all the way down', ''),
    ]),
]

files = {re.sub(r'^\d+-', '', f.split('/')[-1][:-4]): f for f in glob.glob(src + '/*.png')}


def img(path):
    im = Image.open(path).convert('RGB')
    phone = im.width < 1000
    w = 780 if phone else 1440
    if im.width > w:
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=80, optimize=True)
    return base64.b64encode(b.getvalue()).decode(), phone


parts, n = [], 0
for title, lead, shots in CHAPTERS:
    parts.append(f'<div class="chapter"><h2>{html.escape(title)}</h2><p>{html.escape(lead)}</p></div>')
    row = []
    for slug, t, c in shots:
        if slug not in files:
            print('missing shot', slug)
            continue
        n += 1
        data, phone = img(files[slug])
        fig = (f'<figure class="{"phone" if phone else ""}"><div class="cap"><span class="n">{n}</span><div><h3>{html.escape(t)}</h3>'
               f'{"<p>" + html.escape(c) + "</p>" if c else ""}</div></div>'
               f'<img loading="lazy" src="data:image/jpeg;base64,{data}" alt="{html.escape(t)}"></figure>')
        if phone:
            row.append(fig)
        else:
            if row:
                parts.append('<div class="phones">' + ''.join(row) + '</div>')
                row = []
            parts.append(fig)
    if row:
        parts.append('<div class="phones">' + ''.join(row) + '</div>')

rows = ''.join(
    f'<tr><td class="mark {"ok" if r["ok"] else "bad"}">{"✓" if r["ok"] else "✕"}</td><td class="area">{html.escape(r["area"])}</td>'
    f'<td><div class="claim">{html.escape(r["text"])}</div><div class="note">{html.escape(r.get("note") or "")}</div></td></tr>'
    for r in results)

doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Engineering Portal: reviewed end to end</title><style>
:root{{color-scheme:light}}
body{{margin:0;background:#f5f5f7;color:#1d1d1f;font:17px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif;-webkit-font-smoothing:antialiased}}
header{{max-width:980px;margin:0 auto;padding:96px 24px 24px;text-align:center}}
header h1{{font-size:clamp(40px,7vw,64px);letter-spacing:-.035em;line-height:1.05;margin:0}}
header p{{font-size:21px;color:#6e6e73;margin:18px auto 0;max-width:700px}}
.score{{display:inline-flex;align-items:center;gap:10px;margin-top:28px;padding:10px 18px;border-radius:999px;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.06);font-size:15px;color:#1d1d1f;text-decoration:none}}
.score b{{color:#1d8f3f}}
.chapter{{max-width:1100px;margin:0 auto;padding:88px 24px 8px}}
.chapter h2{{font-size:clamp(30px,4.5vw,44px);letter-spacing:-.03em;margin:0}}
.chapter p{{font-size:21px;color:#6e6e73;margin:6px 0 0}}
figure{{max-width:1100px;margin:0 auto;padding:36px 24px}}
.cap{{display:flex;gap:14px;align-items:flex-start;margin-bottom:18px}}
.n{{flex:none;width:28px;height:28px;border-radius:50%;background:#0071e3;color:#fff;font-weight:600;display:flex;align-items:center;justify-content:center;font-size:14px;margin-top:2px}}
h3{{font-size:23px;letter-spacing:-.015em;margin:0}}
.cap p{{color:#6e6e73;margin:2px 0 0;font-size:17px}}
img{{width:100%;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.12);display:block;background:#fff}}
.phones{{max-width:1100px;margin:0 auto;display:flex;flex-wrap:wrap;gap:0 24px;justify-content:flex-start}}
.phones figure{{margin:0;flex:0 1 340px}}
.phones img{{border-radius:28px}}
.checked{{max-width:1100px;margin:0 auto;padding:96px 24px 40px}}
.checked h2{{font-size:clamp(30px,4.5vw,44px);letter-spacing:-.03em;margin:0}}
.checked > p{{font-size:19px;color:#6e6e73;margin:6px 0 28px;max-width:760px}}
table{{width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.06)}}
td{{padding:14px 16px;border-top:1px solid #f0f0f2;vertical-align:top;font-size:15px}}
tr:first-child td{{border-top:0}}
.mark{{width:20px;font-weight:700}}.ok{{color:#1d8f3f}}.bad{{color:#d70015}}
.area{{color:#86868b;white-space:nowrap;width:1%}}
.claim{{font-weight:500}}.note{{color:#6e6e73;font-size:14px;margin-top:2px;overflow-wrap:anywhere}}
footer{{text-align:center;color:#86868b;font-size:14px;padding:40px 24px 80px}}
@media (max-width:640px){{.area{{display:none}}figure{{padding:28px 16px}}.chapter{{padding:64px 16px 4px}}}}
</style></head><body>
<header><h1>Engineering Portal</h1>
<p>The whole system, reviewed end to end. Every screen below was captured from the portal running locally, during the same run that checked the documentation against it.</p>
<a class="score" href="#checked"><b>{passed} of {len(results)}</b> documented claims pass in a real browser</a></header>
{''.join(parts)}
<div class="checked" id="checked"><h2>What was checked</h2>
<p>Each line is a claim the README makes. A script drove a real browser through it and recorded what it saw.</p>
<table>{rows}</table></div>
<div class="checked" style="padding-top:56px"><h2>What is not here yet</h2>
<p>Said plainly, so nothing above reads as more than it is.</p>
<table>
<tr><td class="area">Not checked</td><td><div class="claim">A real Devin run</div><div class="note">The demo has no Devin key, so the built-in drafter stood in for Devin. The Devin connection itself is covered by unit tests only.</div></td></tr>
<tr><td class="area">Not built</td><td><div class="claim">Sign-in and permissions</div><div class="note">Anyone who can open the portal can edit it.</div></td></tr>
<tr><td class="area">Deferred</td><td><div class="claim">Action blocks and living maps</div><div class="note">Features 3 and 5 of the plan, set aside when the scope was chosen.</div></td></tr>
<tr><td class="area">Not built</td><td><div class="claim">Smaller plan items</div><div class="note">Glossary hover cards, a message to the owner when a page goes stale, drag-to-bind and autocomplete in the API tools, graph and schema views, answers inside search.</div></td></tr>
</table></div>
<footer>Demo data. Captured on {datetime.date.today().strftime('%B %-d, %Y')}.</footer></body></html>'''
open(out, 'w').write(doc)
print(out, round(len(doc) / 1024 / 1024, 1), 'MB,', n, 'screens,', passed, 'of', len(results), 'claims pass')

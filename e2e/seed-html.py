#!/usr/bin/env python3
"""Puts the HTML pages in backend/src/main/resources/seed/pages into the demo content.

A page made for the page builder is one HTML file. In a running portal you add it with
New page -> Use your own AI agent -> drop the file. The demo seeds the same pages from here, so a
fresh start has them: edit the .html file, then run this script (python3 e2e/seed-html.py).
"""
import json, pathlib

root = pathlib.Path(__file__).resolve().parent.parent / 'backend/src/main/resources/seed'
path = root / 'demo-content.json'
seed = json.loads(path.read_text())

SPACE = {'slug': 'lightspeed', 'name': 'LightSpeed', 'icon': '⚡', 'accent': 'orange', 'order': 9,
         'tagline': 'Pages the LightSpeed site shows, made in the page builder', 'kind': 'product', 'owner': 'LightSpeed', 'pages': []}
PAGES = [{
    'file': 'provider-discovery.html', 'slug': 'provider-discovery', 'title': 'Provider discovery',
    'summary': 'Find the nouns and actions in your API, so they can become LightSpeed resource types and workflows.',
    'tags': ['provider', 'discovery', 'openapi'],
}]

space = next((s for s in seed['spaces'] if s['slug'] == SPACE['slug']), None)
if space is None:
    space = SPACE
    seed['spaces'].append(space)
for i, p in enumerate(PAGES):
    page = {'slug': p['slug'], 'landing': i == 0, 'order': i, 'owner': 'LightSpeed', 'reviewBy': '2027-06-15', 'tags': p['tags'],
            'content': {'title': p['title'], 'summary': p['summary'], 'blocks': [{'type': 'html', 'markdown': (root / 'pages' / p['file']).read_text()}]}}
    space['pages'] = [x for x in space['pages'] if x['slug'] != p['slug']] + [page]
path.write_text(json.dumps(seed, indent=2, ensure_ascii=False) + '\n')
print('seeded', [p['slug'] for p in PAGES])

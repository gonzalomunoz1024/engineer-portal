#!/usr/bin/env python3
"""Publishes an HTML file as a page of a running portal, through the portal's own API.

  python3 e2e/push-page.py <file.html> <product slug> <page slug> [portal address]

The same three calls the editor makes: read the page, save a draft, publish. The page must exist.
"""
import json, sys, urllib.request

html, space, page = open(sys.argv[1]).read(), sys.argv[2], sys.argv[3]
base = sys.argv[4] if len(sys.argv) > 4 else 'http://localhost:8080'

def call(method, url, body=None):
    req = urllib.request.Request(base + url, method=method, headers={'Content-Type': 'application/json'},
                                 data=json.dumps(body).encode() if body is not None else None)
    return json.load(urllib.request.urlopen(req))

current = call('GET', f'/v1/spaces/{space}/pages/{page}')
content = current['content']
content['blocks'] = [{'type': 'html', 'markdown': html}]
call('PUT', f"/v1/pages/{current['page']['id']}/draft", {'content': content})
published = call('POST', f"/v1/pages/{current['page']['id']}/publish", {'note': 'Updated from ' + sys.argv[1].split('/')[-1]})
print('published', space + '/' + page, 'version', published.get('version'))

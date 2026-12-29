#!/usr/bin/env node
// Makes every page from content.json:  node _source/build.mjs   (the studio does the same by itself when it publishes)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { render } from '../studio/render.js';
import { SITE } from '../studio/config.js';
const R = new URL('../', import.meta.url).pathname, put = (p, s) => { mkdirSync(R + p, { recursive: true }); writeFileSync(R + p + '/index.html', s); };
const pages = render(JSON.parse(readFileSync(R + 'content.json', 'utf8')), SITE);
for (const [p, { html }] of Object.entries(pages)) put(p, html);
console.log(Object.keys(pages).length, 'pages');

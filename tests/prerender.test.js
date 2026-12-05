import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, homeHtml, pageHtml, rich } from '../scripts/prerender-pages.mjs'
import { areaPages, getContentRoutes, servicePages } from '../src/config/pages.js'

const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const count = (html, re) => [...html.matchAll(re)].length
const ld = (html) =>
  [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]))

test('a service page carries its own head, schema, text and links', () => {
  const page = servicePages.find((p) => p.slug === 'tree-removal')
  const html = pageHtml(shell, page, 'service')
  assert.ok(html.includes(`<title>${page.title.replace('&', '&amp;')}</title>`))
  assert.equal(count(html, /<title>/g), 1)
  assert.equal(count(html, /<link rel="canonical"/g), 1)
  assert.ok(html.includes('<link rel="canonical" href="https://dagesservices.com/services/tree-removal" />'))
  assert.ok(html.includes('<meta property="og:url" content="https://dagesservices.com/services/tree-removal" />'))
  assert.ok(!html.includes('Tree Removal &amp; Storm Cleanup in Plant City, FL | Dages Services'), 'home title is gone')
  const types = ld(html).map((b) => b['@type'])
  assert.deepEqual(types, ['BreadcrumbList', 'Service', 'FAQPage'])
  assert.ok(!html.includes('id="local-business-jsonld"') && !html.includes('id="faq-page-jsonld"'))
  assert.equal(count(html, /data-prerendered/g), 3)
  assert.ok(html.includes(`>${page.h1.replace('&', '&amp;')}</h1>`))
  assert.ok(html.includes(page.sections[0].heading))
  assert.ok(html.includes('<a href="/services/stump-grinding"'), 'the copy\'s own link')
  for (const route of getContentRoutes()) {
    if (route.path !== '/') assert.ok(html.includes(`href="${route.path}"`), route.path)
  }
  assert.ok(html.includes('<script type="module" src="/src/main.jsx"></script>'), 'the app still starts')
})

test('a city page names its city and has no Service schema', () => {
  const page = areaPages.find((p) => p.slug === 'brandon')
  const html = pageHtml(shell, page, 'area')
  assert.ok(html.includes('<title>Tree Service in Brandon, FL | Dages Services</title>'))
  assert.ok(html.includes('href="https://dagesservices.com/areas/brandon"'))
  assert.deepEqual(ld(html).map((b) => b['@type']), ['BreadcrumbList', 'FAQPage'])
})

test('the SEO pod\'s override wins, as in the app', () => {
  const page = servicePages[0]
  const html = pageHtml(shell, page, 'service', {
    [`/services/${page.slug}`]: { title: 'Pod "title" <1>', description: 'Pod description' },
  })
  assert.ok(html.includes('<title>Pod &quot;title&quot; &lt;1&gt;</title>'))
  assert.ok(html.includes('<meta name="description" content="Pod description" />'))
})

test('copy is escaped and only its own links become anchors', () => {
  assert.equal(rich('a <b> & [x](/y) c'), 'a &lt;b&gt; &amp; <a href="/y" class="underline underline-offset-2 hover:text-ink">x</a> c')
  assert.ok(rich('[UF](https://ask.ifas.ufl.edu/p)').includes('rel="noopener noreferrer"'))
})

test('the home page keeps its head and gains a link to every page', () => {
  const html = homeHtml(shell)
  assert.ok(html.includes('<link rel="canonical" href="https://dagesservices.com/" />'))
  assert.ok(html.includes('id="local-business-jsonld"'))
  for (const route of getContentRoutes()) {
    if (route.path !== '/') assert.ok(html.includes(`href="${route.path}"`), route.path)
  }
})

test('build writes one file per page and a shell change it cannot place stops the build', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dages-dist-'))
  writeFileSync(join(dist, 'index.html'), shell)
  const written = build(dist)
  assert.equal(written.length, servicePages.length + areaPages.length)
  assert.ok(existsSync(join(dist, 'services', 'tree-removal.html')))
  assert.ok(existsSync(join(dist, 'areas', 'land-o-lakes.html')))
  const city = readFileSync(join(dist, 'areas', 'plant-city.html'), 'utf8')
  assert.ok(!city.includes('position:absolute;width:1px'), 'pages are cut from the shell, not from the home page')
  assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes('href="/areas/plant-city"'))
  assert.throws(() => pageHtml(shell.replace('<div id="root"></div>', '<div id="app"></div>'), servicePages[0], 'service'), /empty #root/)
})

// Static pages: after `vite build`, write each service and city page as its own HTML file,
// so the page's title, description, canonical, schema, text and links are in the file the
// server sends, before any script runs. Until now every address served the one index.html,
// which names the home page's title and canonical and holds no text or links.
//
//   dist/services/<slug>.html, dist/areas/<slug>.html   one per page in src/config/pages.js
//   dist/index.html                                     gains a list of links to all of them
//
// Netlify serves /services/tree-removal from services/tree-removal.html before it looks at
// the rewrite to /index.html in _redirects (a rewrite without "!" never shadows a file). The
// app then starts in the browser exactly as before and draws the same page over the built
// text (main.jsx uses createRoot, which replaces what is inside #root).
//
// The text here is the page's own copy from pages.js, the same words the app shows; nothing
// is written for crawlers that a visitor does not get. Photos and the lead form are the
// app's and are not in the built text.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  SITE_ORIGIN,
  areaPages,
  areaPath,
  resolveRelated,
  servicePages,
  servicePath,
} from '../src/config/pages.js'
import { breadcrumbJsonLd, pageFaqJsonLd, serviceJsonLd } from '../src/lib/pageSchema.js'
import { titleOverride } from '../src/lib/titleOverrides.js'

export function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const LINK = 'underline underline-offset-2 hover:text-ink'

/** The copy's [label](href) links as anchors; everything else escaped. */
export function rich(text) {
  let out = ''
  let last = 0
  for (const m of String(text).matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    out += esc(text.slice(last, m.index))
    const [label, href] = [m[1], m[2]]
    out += href.startsWith('/')
      ? `<a href="${esc(href)}" class="${LINK}">${esc(label)}</a>`
      : `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="${LINK}">${esc(label)}</a>`
    last = m.index + m[0].length
  }
  return out + esc(String(text).slice(last))
}

function sectionHtml(section) {
  if (section.type === 'gallery') return '' // photos load in the app
  const list = (tag, cls, items) =>
    items?.length
      ? `<${tag} class="mt-3 ${cls} space-y-2 pl-5 text-ink/70">${items.map((i) => `<li>${rich(i)}</li>`).join('')}</${tag}>`
      : ''
  return [
    '<section>',
    `<h2 class="text-xl font-bold text-ink sm:text-2xl">${esc(section.heading)}</h2>`,
    section.body ? `<p class="mt-2 text-ink/70">${rich(section.body)}</p>` : '',
    list('ul', 'list-disc', section.bullets),
    list('ol', 'list-decimal', section.steps),
    ...(section.paragraphs ?? []).map((p) => `<p class="mt-3 text-ink/70">${rich(p)}</p>`),
    '</section>',
  ].join('')
}

/** Every page of the site as {to, label}: the links a crawler follows from any built page. */
export function siteLinks() {
  return {
    services: servicePages.map((p) => ({ to: servicePath(p.slug), label: p.jobType || p.h1 })),
    areas: areaPages.map((p) => ({ to: areaPath(p.slug), label: p.city })),
  }
}

function linkList(label, links) {
  return `<nav aria-label="${esc(label)}"><ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">${links
    .map((l) => `<li><a href="${esc(l.to)}" class="${LINK}">${esc(l.label)}</a></li>`)
    .join('')}</ul></nav>`
}

/** What goes inside #root for a service or city page: the page's own copy, in its order. */
export function bodyHtml(page) {
  const related = resolveRelated(page.related)
  const links = siteLinks()
  const text = (page.sections ?? []).map(sectionHtml).join('')
  return [
    '<div style="height:4rem" aria-hidden="true"></div>', // where the app's header goes
    '<main class="bg-brandTint">',
    '<div class="mx-auto max-w-5xl px-4 pt-8"><nav aria-label="Breadcrumb" class="text-sm text-ink/60"><ol class="flex flex-wrap gap-2">',
    `<li><a href="/" class="${LINK}">Home</a></li><li aria-hidden="true">/</li><li class="text-ink" aria-current="page">${esc(page.h1)}</li>`,
    '</ol></nav></div>',
    '<section class="mx-auto max-w-5xl px-4 py-8 sm:py-12">',
    `<h1 class="text-3xl font-bold text-ink sm:text-4xl">${esc(page.h1)}</h1>`,
    `<p class="mt-4 max-w-3xl text-base text-ink/80 sm:text-lg">${esc(page.intro)}</p>`,
    '</section>',
    text ? `<div class="mx-auto grid max-w-5xl gap-8 px-4 pb-8 sm:pb-12">${text}</div>` : '',
    page.faqs?.length
      ? `<section class="mx-auto max-w-5xl px-4 py-12"><h2 class="mb-6 text-2xl font-bold text-ink sm:text-3xl">Common questions</h2>${page.faqs
          .map((f) => `<h3 class="mt-4 text-base font-semibold text-ink">${esc(f.question)}</h3><p class="mt-1 text-sm text-ink/70">${rich(f.answer)}</p>`)
          .join('')}</section>`
      : '',
    related.length
      ? `<section class="mx-auto max-w-5xl px-4 py-12"><h2 class="mb-6 text-2xl font-bold text-ink sm:text-3xl">Related pages</h2>${linkList('Related pages', related)}</section>`
      : '',
    '<footer class="mx-auto max-w-5xl px-4 py-10 text-ink/70">',
    linkList('Services', links.services),
    `<div class="mt-3">${linkList('Service areas', links.areas)}</div>`,
    '</footer>',
    '</main>',
  ].join('')
}

/** The home page's built links: read by a crawler, replaced by the app's own footer and service-area links once it starts. */
export function homeLinksHtml() {
  const links = siteLinks()
  return `<div style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">${linkList('Services', links.services)}${linkList('Service areas', links.areas)}</div>`
}

function setTag(html, pattern, replacement, what) {
  if (!pattern.test(html)) throw new Error(`prerender: index.html has no ${what}`)
  return html.replace(pattern, () => replacement)
}

const jsonLd = (id, data) =>
  `<script id="${id}" type="application/ld+json" data-prerendered>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

/** index.html with one page's own head, schema and body. `kind` is 'service' or 'area'. */
export function pageHtml(shell, page, kind, overrides = {}) {
  const path = kind === 'service' ? servicePath(page.slug) : areaPath(page.slug)
  const canonical = `${SITE_ORIGIN}${path}`
  const override = titleOverride(path, overrides) // the SEO pod's seo/titles.json wins, as in SEO.jsx
  const title = override?.title ?? page.title
  const description = override?.description ?? page.metaDescription
  const meta = (attr, key, value) => [
    new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`),
    `<meta ${attr}="${key}" content="${esc(value)}" />`,
    `${key} tag`,
  ]

  let html = shell
  html = setTag(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, 'title')
  html = setTag(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${canonical}" />`, 'canonical')
  for (const [attr, key, value] of [
    ['name', 'description', description],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', canonical],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
  ]) {
    html = setTag(html, ...meta(attr, key, value))
  }
  // The home page's business and FAQ schema are the home page's alone (the app removes them elsewhere too).
  for (const id of ['local-business-jsonld', 'faq-page-jsonld']) {
    html = html.replace(new RegExp(`\\s*<script id="${id}"[^>]*>[\\s\\S]*?</script>`), '')
  }
  const schema = [
    jsonLd('breadcrumb-jsonld-built', breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: page.h1 }])),
    kind === 'service' ? jsonLd('service-jsonld-built', serviceJsonLd(page)) : '',
    page.faqs?.length ? jsonLd('page-faq-jsonld-built', pageFaqJsonLd(page.faqs)) : '',
  ].join('\n    ')
  html = setTag(html, /<\/head>/, `    ${schema}\n  </head>`, '</head>')
  return setTag(html, /<div id="root"><\/div>/, `<div id="root">${bodyHtml(page)}</div>`, 'empty #root')
}

/** index.html for the home page: unchanged but for the links inside #root. */
export function homeHtml(shell) {
  return setTag(shell, /<div id="root"><\/div>/, `<div id="root">${homeLinksHtml()}</div>`, 'empty #root')
}

export function build(dist, overrides = {}) {
  const shell = readFileSync(join(dist, 'index.html'), 'utf8')
  const written = []
  for (const [kind, pages, pathOf] of [
    ['service', servicePages, servicePath],
    ['area', areaPages, areaPath],
  ]) {
    for (const page of pages) {
      const file = join(dist, `${pathOf(page.slug).slice(1)}.html`)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, pageHtml(shell, page, kind, overrides))
      written.push(file)
    }
  }
  // Last: the pages above are cut from the shell as vite built it, without the home page's links block.
  writeFileSync(join(dist, 'index.html'), homeHtml(shell))
  return written
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const overrides = JSON.parse(readFileSync(join(root, 'seo', 'titles.json'), 'utf8'))
  const written = build(join(root, 'dist'), overrides)
  console.log(`Wrote ${written.length} static pages to dist/ (services + areas) and the home page's links`)
}

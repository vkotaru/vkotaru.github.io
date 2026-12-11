import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { panels } from '../src/data/showcase.ts'
import { getSortedPostsData } from '../src/lib/posts.ts'

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, 'out')

function decodeHtmlEntities(input) {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
}

function assertOutFileExists(relPath) {
  const clean = relPath.startsWith('/') ? relPath.slice(1) : relPath
  const fullPath = path.join(OUT_DIR, clean)
  assert.ok(fs.existsSync(fullPath), `Missing exported file: ${fullPath}`)
  const stat = fs.statSync(fullPath)
  assert.ok(stat.isFile() && stat.size > 0, `Empty or non-file export: ${fullPath}`)
  return fullPath
}

test('static export core pages exist and do not serve Jekyll fallback', () => {
  const indexPath = assertOutFileExists('index.html')
  assertOutFileExists('blog/index.html')
  assertOutFileExists('dissertation/index.html')

  const html = fs.readFileSync(indexPath, 'utf8')
  assert.ok(
    html.includes('<title>Prasanth Kotaru | Motion Control Engineer</title>'),
    'Exported index.html missing expected site title',
  )
  assert.ok(
    !html.includes('name="generator" content="Jekyll'),
    'Exported index.html unexpectedly contains Jekyll generator tag',
  )

  const decoded = decodeHtmlEntities(html)
  const { publications } = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/publications.json'), 'utf8'),
  )
  for (const pub of publications) {
    assert.ok(
      decoded.includes(pub.title),
      `Exported index.html missing publication title: ${pub.title}`,
    )
  }
})

test('all blog post slugs are exported with their titles', () => {
  const posts = getSortedPostsData()
  for (const post of posts) {
    const postHtmlPath = assertOutFileExists(`blog/${post.slug}/index.html`)
    const decoded = decodeHtmlEntities(fs.readFileSync(postHtmlPath, 'utf8'))
    assert.ok(
      decoded.includes(post.title),
      `Exported blog/${post.slug}/index.html missing title: ${post.title}`,
    )
  }
})

test('all referenced local media and pdf assets are copied into out/', () => {
  const { publications } = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/publications.json'), 'utf8'),
  )

  for (const pub of publications) {
    assertOutFileExists(pub.image)
    for (const value of Object.values(pub.links || {})) {
      if (typeof value === 'string' && value.startsWith('/')) {
        assertOutFileExists(value)
      }
    }
  }

  for (const panel of panels) {
    if (panel.src?.startsWith('/')) assertOutFileExists(panel.src)
    if (panel.poster?.startsWith('/')) assertOutFileExists(panel.poster)
    if (panel.href && (panel.href.startsWith('/pdf/') || panel.href.startsWith('/media/'))) {
      assertOutFileExists(panel.href)
    }
  }
})

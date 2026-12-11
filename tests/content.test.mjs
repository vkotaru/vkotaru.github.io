import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { panels } from '../src/data/showcase.ts'
import { packages, langColor } from '../src/data/packages.ts'

const ROOT = process.cwd()
const PUBLIC_DIR = path.join(ROOT, 'public')

function assertPublicAssetExists(publicPath, context) {
  assert.ok(publicPath.startsWith('/'), `${context}: expected leading slash, got ${publicPath}`)
  const fullPath = path.join(PUBLIC_DIR, publicPath.slice(1))
  assert.ok(fs.existsSync(fullPath), `${context}: missing public file ${fullPath}`)
  const stat = fs.statSync(fullPath)
  assert.ok(stat.isFile() && stat.size > 0, `${context}: empty or non-file asset ${fullPath}`)
}

test('publications.json schema, links, and local media assets are valid', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'src/data/publications.json'), 'utf8')
  const data = JSON.parse(raw)
  assert.ok(Array.isArray(data.publications) && data.publications.length > 0)

  const seenIds = new Set()
  const validTypes = new Set(['journal', 'conference', 'arxiv', 'dissertation'])
  const validLinkKeys = new Set(['pdf', 'arxiv', 'video', 'github', 'joss'])

  for (const pub of data.publications) {
    assert.equal(typeof pub.id, 'string')
    assert.ok(pub.id.length > 0)
    assert.ok(!seenIds.has(pub.id), `Duplicate publication id: ${pub.id}`)
    seenIds.add(pub.id)

    assert.equal(typeof pub.title, 'string')
    assert.ok(pub.title.trim().length > 0, `Empty title on ${pub.id}`)

    assert.ok(Array.isArray(pub.authors) && pub.authors.length > 0, `Missing authors on ${pub.id}`)
    for (const author of pub.authors) {
      assert.equal(typeof author, 'string')
      assert.ok(author.trim().length > 0, `Empty author on ${pub.id}`)
    }

    assert.equal(typeof pub.venue, 'string')
    assert.ok(pub.venue.trim().length > 0, `Empty venue on ${pub.id}`)

    assert.ok(Number.isInteger(pub.year) && pub.year >= 2015 && pub.year <= 2100, `Invalid year on ${pub.id}`)
    assert.ok(validTypes.has(pub.type), `Invalid type "${pub.type}" on ${pub.id}`)

    if (pub.status !== undefined) {
      assert.equal(typeof pub.status, 'string')
      assert.ok(pub.status.trim().length > 0, `Empty status on ${pub.id}`)
    }

    assert.equal(typeof pub.image, 'string')
    assert.ok(pub.image.startsWith('/media/'), `Expected /media/ image on ${pub.id}, got ${pub.image}`)
    assertPublicAssetExists(pub.image, `publication ${pub.id} image`)

    assert.ok(pub.links && typeof pub.links === 'object', `Missing links object on ${pub.id}`)
    for (const [key, value] of Object.entries(pub.links)) {
      assert.ok(validLinkKeys.has(key), `Unexpected link key "${key}" on ${pub.id}`)
      assert.equal(typeof value, 'string')
      assert.ok(value.length > 0, `Empty link "${key}" on ${pub.id}`)
      if (value.startsWith('/')) {
        assertPublicAssetExists(value, `publication ${pub.id} link.${key}`)
      } else {
        const parsed = new URL(value)
        assert.ok(parsed.protocol === 'https:' || parsed.protocol === 'http:', `Invalid URL protocol on ${pub.id} link.${key}`)
      }
    }
  }
})

test('showcase.ts panels and referenced media/pdf assets are valid', () => {
  assert.ok(Array.isArray(panels) && panels.length > 0)
  const seenLabels = new Set()

  for (const panel of panels) {
    assert.equal(typeof panel.label, 'string')
    assert.ok(panel.label.trim().length > 0)
    assert.ok(!seenLabels.has(panel.label), `Duplicate panel label: ${panel.label}`)
    seenLabels.add(panel.label)

    if (panel.src) {
      assertPublicAssetExists(panel.src, `panel "${panel.label}" src`)
    }
    if (panel.poster) {
      assertPublicAssetExists(panel.poster, `panel "${panel.label}" poster`)
    }
    if (panel.href && (panel.href.startsWith('/pdf/') || panel.href.startsWith('/media/'))) {
      assertPublicAssetExists(panel.href, `panel "${panel.label}" href`)
    }
  }
})

test('packages.ts entries are valid and use supported languages', () => {
  assert.ok(Array.isArray(packages) && packages.length > 0)
  const seenNames = new Set()

  for (const pkg of packages) {
    assert.equal(typeof pkg.name, 'string')
    assert.ok(pkg.name.trim().length > 0)
    assert.ok(!seenNames.has(pkg.name), `Duplicate package name: ${pkg.name}`)
    seenNames.add(pkg.name)

    assert.equal(typeof pkg.blurb, 'string')
    assert.ok(pkg.blurb.trim().length > 0)
    assert.ok(pkg.language in langColor, `Missing langColor entry for "${pkg.language}"`)

    const url = new URL(pkg.github)
    assert.equal(url.protocol, 'https:')
    assert.equal(url.hostname, 'github.com')

    assert.ok(Number.isInteger(pkg.stars) && pkg.stars >= 0)
  }
})

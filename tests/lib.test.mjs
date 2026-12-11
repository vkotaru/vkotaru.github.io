import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { formatPostDate } from '../src/lib/date.ts'
import { getSortedPostsData, getPostData } from '../src/lib/posts.ts'
import { slugify, extractToc } from '../src/lib/toc.ts'
import { collectMetrics } from '../src/lib/metrics.ts'

test('formatPostDate anchors calendar days without off-by-one UTC shift', () => {
  assert.equal(formatPostDate('2026-08-26'), 'August 26, 2026')
  assert.equal(formatPostDate('2024-01-01'), 'January 1, 2024')
  assert.equal(formatPostDate('2024-12-31'), 'December 31, 2024')
})

test('slugify normalizes headings, inline math, code ticks, and emphasis', () => {
  assert.equal(slugify('Hello `Code` $x^2$!'), 'hello-code')
  assert.equal(slugify('*Bold* _Italic_ Section'), 'bold-italic-section')
  assert.equal(slugify('-- Leading and Trailing --'), 'leading-and-trailing')
})

test('extractToc extracts h2/h3 headings and ignores fenced code blocks', () => {
  const md = [
    '# Page Title',
    '## *Intro* with `code`',
    '```python',
    '## Inside Code Fence',
    '### Also Inside Fence',
    '```',
    '### Sub $x^2$ Title',
    '#### Deep Heading',
  ].join('\n')

  assert.deepEqual(extractToc(md), [
    { id: 'intro-with-code', text: 'Intro with code', level: 2 },
    { id: 'sub-title', text: 'Sub $x^2$ Title', level: 3 },
  ])
})

test('getSortedPostsData and getPostData read and sort MDX posts descending', () => {
  const posts = getSortedPostsData()
  assert.ok(posts.length > 0, 'Expected at least one blog post')

  for (let i = 0; i < posts.length; i++) {
    const post = posts[i]
    assert.ok(post.slug.length > 0)
    assert.ok(post.title.length > 0)
    assert.match(post.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(post.description.length > 0)
    assert.ok(post.content.length > 0)
    if (i > 0) {
      assert.ok(
        posts[i - 1].date >= post.date,
        `Posts not sorted descending: ${posts[i - 1].date} < ${post.date}`,
      )
    }
  }

  const first = getPostData(posts[0].slug)
  assert.ok(first)
  assert.equal(first.slug, posts[0].slug)
  assert.equal(first.title, posts[0].title)
  assert.equal(first.date, posts[0].date)
  assert.equal(first.content, posts[0].content)

  assert.equal(getPostData('does-not-exist-xyz'), null)
})

test('collectMetrics filters valid Metric elements from mixed React children', () => {
  const children = [
    '\n  ',
    React.createElement('div', { key: 'm1', icon: '⚡', name: 'Latency' }, '1 ms'),
    null,
    false,
    React.createElement('span', { key: 'other' }, 'ignore me'),
    React.createElement('div', { key: 'm2', icon: '🎯', name: 'Accuracy' }, '99%'),
  ]

  const metrics = collectMetrics(children)
  assert.equal(metrics.length, 2)
  assert.deepEqual(
    metrics.map((el) => el.props.name),
    ['Latency', 'Accuracy'],
  )
})

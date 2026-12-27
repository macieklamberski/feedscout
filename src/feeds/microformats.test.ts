import { describe, expect, it } from 'bun:test'
import { readHFeed } from './microformats.js'

describe('readHFeed', () => {
  it('should read an h-feed with an h-entry', () => {
    const value = `
      <title>Page title</title>
      <main class="blog h-feed">
        <h1 class="p-name">
          Example
          Blog
        </h1>
        <article class="h-entry"><h2 class="p-name">First post</h2></article>
      </main>
    `
    const expected = { title: 'Example Blog' }

    expect(readHFeed(value)).toEqual(expected)
  })

  it('should read a feed name that follows the entries', () => {
    const value = `
      <div class="h-feed">
        <article class="h-entry"><h2 class="p-name">First post</h2></article>
        <footer><span class="p-name">Example Blog</span></footer>
      </div>
    `
    const expected = { title: 'Example Blog' }

    expect(readHFeed(value)).toEqual(expected)
  })

  it('should not take the name of an author or an entry as the feed name', () => {
    const value = `
      <title>Page title</title>
      <div class="h-feed">
        <div class="p-author h-card"><span class="p-name">Jane Doe</span></div>
        <article class="h-entry"><h2 class="p-name">First post</h2></article>
      </div>
    `
    const expected = { title: 'Page title' }

    expect(readHFeed(value)).toEqual(expected)
  })

  it('should name the h-feed that holds an entry', () => {
    const value = `
      <div class="h-feed"><h2 class="p-name">Empty</h2></div>
      <div class="h-feed">
        <h2 class="p-name">Example Blog</h2>
        <article class="h-entry">First post</article>
      </div>
    `
    const expected = { title: 'Example Blog' }

    expect(readHFeed(value)).toEqual(expected)
  })

  it('should read two h-entry outside an h-feed', () => {
    const value = `
      <title>Page title</title>
      <article class="h-entry">First post</article>
      <article class="h-entry">Second post</article>
    `
    const expected = { title: 'Page title' }

    expect(readHFeed(value)).toEqual(expected)
  })

  it('should read a page without a title', () => {
    const value = '<p class="h-entry">First post</p><p class="h-entry">Second post</p>'

    expect(readHFeed(value)).toEqual({})
  })

  it('should return undefined for a single h-entry', () => {
    const value = '<article class="h-entry">Post</article>'

    expect(readHFeed(value)).toBeUndefined()
  })

  it('should return undefined for a single h-entry with a reply inside', () => {
    const value = '<article class="h-entry">Post<div class="h-entry">Reply</div></article>'

    expect(readHFeed(value)).toBeUndefined()
  })

  it('should return undefined for an h-feed without an h-entry', () => {
    const value = '<div class="h-feed"><h1 class="p-name">Example Blog</h1></div>'

    expect(readHFeed(value)).toBeUndefined()
  })

  it('should return undefined for an empty h-feed beside a single h-entry', () => {
    const value = '<div class="h-feed"></div><article class="h-entry">Post</article>'

    expect(readHFeed(value)).toBeUndefined()
  })

  it('should read deeply nested markup with many names', () => {
    const depth = 20_000
    const value = `${'<div class="h-feed"><div>'.repeat(depth)}${'<b class="h-card"><i class="p-name">Jane</i></b>'.repeat(depth)}`

    expect(readHFeed(value)).toBeUndefined()
  })
})

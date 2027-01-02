import { describe, expect, it } from 'bun:test'
import { createReadLink } from './links.js'
import {
  type Element,
  findDescendant,
  findElement,
  findElements,
  getJsonLd,
  getMetaContent,
  getScriptText,
  hasAnyMeta,
  hasClass,
  hasElementWithId,
  hasMetaContent,
  readLinkAttribute,
  releaseParsedPage,
} from './pages.js'

describe('hasAnyMeta', () => {
  const markers: Array<[string, string]> = [
    ['generator', 'pixelfed'],
    ['application-name', 'Pixelfed'],
  ]

  it('should return true when the first marker matches', () => {
    const value = '<meta name="generator" content="pixelfed">'

    expect(hasAnyMeta(value, markers)).toBe(true)
  })

  it('should return true when a later marker matches', () => {
    const value = '<meta name="application-name" content="Pixelfed">'

    expect(hasAnyMeta(value, markers)).toBe(true)
  })

  it('should return false when no marker matches', () => {
    const value = '<meta name="generator" content="WordPress 6.4">'

    expect(hasAnyMeta(value, markers)).toBe(false)
  })

  it('should return false for an empty marker list', () => {
    const value = '<meta name="generator" content="pixelfed">'

    expect(hasAnyMeta(value, [])).toBe(false)
  })
})

describe('hasMetaContent', () => {
  it('should return true when name comes before content', () => {
    const value = '<meta name="generator" content="Mastodon v4.2.0">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should return true when content comes before name', () => {
    const value = '<meta content="Mastodon v4.2.0" name="generator">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should return true when using property attribute', () => {
    const value = '<meta property="og:site_name" content="GitLab">'

    expect(hasMetaContent(value, 'og:site_name', 'GitLab')).toBe(true)
  })

  it('should return true when content comes before property', () => {
    const value = '<meta content="GitLab" property="og:site_name">'

    expect(hasMetaContent(value, 'og:site_name', 'GitLab')).toBe(true)
  })

  it('should return true when content starts with value', () => {
    const value = '<meta name="generator" content="Lemmy v0.19.5">'

    expect(hasMetaContent(value, 'generator', 'Lemmy')).toBe(true)
  })

  it('should return true when tag has additional attributes', () => {
    const value = '<meta charset="utf-8" name="generator" content="Mastodon v4.2.0" />'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should return true when meta tag is embedded in full HTML', () => {
    const value = '<html><head><meta name="generator" content="Mastodon v4.2.0"></head></html>'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should be case-insensitive for tag and attribute names', () => {
    const value = '<META NAME="generator" CONTENT="Mastodon">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should return false when name does not match', () => {
    const value = '<meta name="description" content="Mastodon">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when content does not match', () => {
    const value = '<meta name="generator" content="WordPress">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when content is a suffix match', () => {
    const value = '<meta name="generator" content="not-Mastodon">'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when content attribute is missing', () => {
    expect(hasMetaContent('<meta name="generator">', 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when meta tag is absent', () => {
    const value = '<html><body>Mastodon generator</body></html>'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false for empty HTML', () => {
    expect(hasMetaContent('', 'generator', 'Mastodon')).toBe(false)
  })

  it('should match a name and value with regex metacharacters literally', () => {
    const value = '<meta name="og:site_name(beta)" content="C++ Blog">'

    expect(hasMetaContent(value, 'og:site_name(beta)', 'C++ Blog')).toBe(true)
  })

  it('should match single-quoted attribute values', () => {
    const value = "<meta name='generator' content='Mastodon v4.2.0'>"

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should match unquoted attribute values', () => {
    const value = '<meta name=generator content=Mastodon>'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(true)
  })

  it('should return false when the name is in a data attribute', () => {
    const value = `
      <meta
        data-name="generator"
        data-content="Mastodon"
      >
    `

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when the meta tag is in a comment', () => {
    const value = '<!-- <meta name="generator" content="Mastodon"> -->'

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })

  it('should return false when the meta tag is in a script string', () => {
    const value = `<script>const tag = '<meta name="generator" content="Mastodon">'</script>`

    expect(hasMetaContent(value, 'generator', 'Mastodon')).toBe(false)
  })
})

describe('getMetaContent', () => {
  it('should return the content of a meta tag by name', () => {
    const value = '<meta name="generator" content="Mastodon v4.2.0">'

    expect(getMetaContent(value, 'generator')).toBe('Mastodon v4.2.0')
  })

  it('should return the content of a meta tag by property', () => {
    const value = '<meta property="og:image" content="https://example.com/avatar.png">'

    expect(getMetaContent(value, 'og:image')).toBe('https://example.com/avatar.png')
  })

  it('should return the content when content comes before property', () => {
    const value = '<meta content="https://example.com/avatar.png" property="og:image">'

    expect(getMetaContent(value, 'og:image')).toBe('https://example.com/avatar.png')
  })

  it('should return the first matching meta tag', () => {
    const value = `
      <meta
        property="og:image"
        content="https://example.com/first.png"
      >
      <meta
        property="og:image"
        content="https://example.com/second.png"
      >
    `

    expect(getMetaContent(value, 'og:image')).toBe('https://example.com/first.png')
  })

  it('should keep an apostrophe inside a double-quoted value', () => {
    const value = `<meta property="og:title" content="Tom's blog">`

    expect(getMetaContent(value, 'og:title')).toBe("Tom's blog")
  })

  it('should keep a double quote inside a single-quoted value', () => {
    const value = `<meta property="og:title" content='Say "hi"'>`

    expect(getMetaContent(value, 'og:title')).toBe('Say "hi"')
  })

  it('should decode entities in the value', () => {
    const value = '<meta property="og:image" content="https://example.com/a.png?w=1&amp;h=2">'

    expect(getMetaContent(value, 'og:image')).toBe('https://example.com/a.png?w=1&h=2')
  })

  it('should ignore a data-content attribute after content', () => {
    const value = `
      <meta
        name="generator"
        content="Drupal"
        data-content="other"
      >
    `

    expect(getMetaContent(value, 'generator')).toBe('Drupal')
  })

  it('should return the content when attributes have whitespace around equals signs', () => {
    const value = '<meta name = "generator" content = "Drupal">'

    expect(getMetaContent(value, 'generator')).toBe('Drupal')
  })

  it('should return an empty string for an empty content attribute', () => {
    expect(getMetaContent('<meta name="generator" content="">', 'generator')).toBe('')
  })

  it('should return undefined when no meta tag matches', () => {
    const value = '<meta name="description" content="A blog">'

    expect(getMetaContent(value, 'generator')).toBeUndefined()
  })

  it('should return undefined when the meta tag is in a comment', () => {
    const value = '<!-- <meta name="generator" content="Drupal"> -->'

    expect(getMetaContent(value, 'generator')).toBeUndefined()
  })

  it('should read each page when called with different pages in turn', () => {
    const first = '<meta name="generator" content="Drupal">'
    const second = '<meta name="generator" content="Joomla">'

    expect(getMetaContent(first, 'generator')).toBe('Drupal')
    expect(getMetaContent(second, 'generator')).toBe('Joomla')
    expect(getMetaContent(first, 'generator')).toBe('Drupal')
  })
})

describe('findDescendant', () => {
  const value = '<div id="card"><span><img src="nested.png"></span></div><img src="outside.png">'

  it('should return a nested descendant that passes the test', () => {
    const card = findElement(value, (element) => element.attribs.id === 'card') as Element

    expect(findDescendant(card, (element) => element.name === 'img')).toMatchObject({
      attribs: { src: 'nested.png' },
    })
  })

  it('should return undefined when no descendant passes the test', () => {
    const card = findElement(value, (element) => element.attribs.id === 'card') as Element

    expect(findDescendant(card, (element) => element.name === 'a')).toBeUndefined()
  })
})

describe('releaseParsedPage', () => {
  it('should drop the parsed page so the same content is parsed again', () => {
    const value = '<p id="card"></p>'
    const cached = findElement(value, (element) => element.attribs.id === 'card')

    expect(findElement(value, (element) => element.attribs.id === 'card')).toBe(cached)

    releaseParsedPage()

    expect(findElement(value, (element) => element.attribs.id === 'card')).not.toBe(cached)
  })
})

describe('findElement', () => {
  it('should return the first element passing the test', () => {
    const value = `
      <img src="https://example.com/first.png">
      <img src="https://example.com/second.png">
    `
    const element = findElement(value, (element) => element.name === 'img')

    expect(element).toMatchObject({
      attribs: {
        src: 'https://example.com/first.png',
      },
    })
  })

  it('should let the test read the parent element', () => {
    const value = `
      <img src="https://example.com/logo.png">
      <div class="avatar"><img src="https://example.com/avatar.png"></div>
    `
    const element = findElement(value, (element) => hasClass(element.parent, 'avatar'))

    expect(element).toMatchObject({
      attribs: {
        src: 'https://example.com/avatar.png',
      },
    })
  })

  it('should decode entities in attribute values', () => {
    const value = '<a href="https://example.com/?a=1&amp;b=2">Link</a>'
    const element = findElement(value, (element) => element.name === 'a')

    expect(element).toMatchObject({
      attribs: {
        href: 'https://example.com/?a=1&b=2',
      },
    })
  })

  it('should not match markup inside a comment', () => {
    const value = '<!-- <img src="https://example.com/avatar.png"> -->'

    expect(findElement(value, (element) => element.name === 'img')).toBeUndefined()
  })

  it('should not match markup inside script text', () => {
    const value = '<script>const html = \'<img src="https://example.com/avatar.png">\'</script>'

    expect(findElement(value, (element) => element.name === 'img')).toBeUndefined()
  })

  it('should return undefined for empty content', () => {
    expect(findElement('', () => true)).toBeUndefined()
  })

  it('should return undefined for undefined content', () => {
    expect(findElement(undefined, () => true)).toBeUndefined()
  })
})

describe('findElements', () => {
  it('should return every element passing the test in document order', () => {
    const value = `
      <img src="https://example.com/first.png">
      <a href="https://example.com/">Home</a>
      <img src="https://example.com/second.png">
    `
    const elements = findElements(value, (element) => element.name === 'img')

    expect(elements).toMatchObject([
      { attribs: { src: 'https://example.com/first.png' } },
      { attribs: { src: 'https://example.com/second.png' } },
    ])
  })

  it('should return an empty array when no element passes the test', () => {
    expect(findElements('<p>Text</p>', (element) => element.name === 'img')).toHaveLength(0)
  })
})

describe('hasElementWithId', () => {
  it('should return true for an element with the id', () => {
    expect(hasElementWithId('<body id="phpbb"></body>', 'phpbb')).toBe(true)
  })

  it('should return true for a single-quoted id', () => {
    expect(hasElementWithId("<body id='phpbb'></body>", 'phpbb')).toBe(true)
  })

  it('should return false for an id with another value', () => {
    expect(hasElementWithId('<body id="phpbb-forum"></body>', 'phpbb')).toBe(false)
  })

  it('should return false for the id inside a comment', () => {
    expect(hasElementWithId('<!-- <body id="phpbb"> -->', 'phpbb')).toBe(false)
  })
})

describe('hasClass', () => {
  it('should return true for a class among others', () => {
    const element = findElement('<img class="image avatar is-96x96">', () => true)

    expect(hasClass(element, 'avatar')).toBe(true)
  })

  it('should return true for a class in another case', () => {
    const element = findElement('<div class="Lemmy-Site">', () => true)

    expect(hasClass(element, 'lemmy-site')).toBe(true)
  })

  it('should return false for a class that only starts with the name', () => {
    const element = findElement('<img class="avatar-placeholder">', () => true)

    expect(hasClass(element, 'avatar')).toBe(false)
  })

  it('should return false for an element without a class', () => {
    const element = findElement('<img>', () => true)

    expect(hasClass(element, 'avatar')).toBe(false)
  })

  it('should return false for the document as parent', () => {
    const element = findElement('<img class="avatar">', () => true)

    expect(hasClass(element?.parent, 'avatar')).toBe(false)
  })

  it('should return false for null', () => {
    expect(hasClass(null, 'avatar')).toBe(false)
  })
})

describe('getScriptText', () => {
  it('should return the text of the script with the id', () => {
    const value = `
      <script
        id="__INITIAL_STATE__"
        type="application/json"
      >{"user":"alice"}</script>
    `

    expect(getScriptText(value, '__INITIAL_STATE__')).toBe('{"user":"alice"}')
  })

  it('should return an empty string for an empty script', () => {
    expect(getScriptText('<script id="state"></script>', 'state')).toBe('')
  })

  it('should return undefined for a non-script element with the id', () => {
    expect(getScriptText('<div id="state">{}</div>', 'state')).toBeUndefined()
  })

  it('should return undefined without a script with the id', () => {
    expect(getScriptText('<script id="other">{}</script>', 'state')).toBeUndefined()
  })
})

describe('getJsonLd', () => {
  it('should return every parsed JSON-LD block', () => {
    const value = `
      <script type="application/ld+json">{"@type":"Person"}</script>
      <script type="application/ld+json">[{"@type":"WebSite"}]</script>
    `
    const expected = [{ '@type': 'Person' }, [{ '@type': 'WebSite' }]]

    expect(getJsonLd(value)).toEqual(expected)
  })

  it('should read a block that starts with a byte order mark', () => {
    const value = '<script type="application/ld+json">\ufeff{"@type":"Person"}</script>'
    const expected = [{ '@type': 'Person' }]

    expect(getJsonLd(value)).toEqual(expected)
  })

  it('should read a block with other attributes in any order', () => {
    const value = `
      <script
        data-rh="true"
        type="application/ld+json"
      >{"@type":"Person"}</script>
    `
    const expected = [{ '@type': 'Person' }]

    expect(getJsonLd(value)).toEqual(expected)
  })

  it('should read a block whose JSON contains a less-than sign', () => {
    const value = '<script type="application/ld+json">{"name":"A <3 B"}</script>'
    const expected = [{ name: 'A <3 B' }]

    expect(getJsonLd(value)).toEqual(expected)
  })

  it('should skip a block with invalid JSON', () => {
    const value = `
      <script type="application/ld+json">{invalid</script>
      <script type="application/ld+json">{"@type":"Person"}</script>
    `
    const expected = [{ '@type': 'Person' }]

    expect(getJsonLd(value)).toEqual(expected)
  })

  it('should skip scripts of another type', () => {
    const value = '<script type="application/json">{"@type":"Person"}</script>'

    expect(getJsonLd(value)).toHaveLength(0)
  })

  it('should return empty array for empty content', () => {
    expect(getJsonLd('')).toHaveLength(0)
  })
})

describe('readLinkAttribute', () => {
  it('should read an attribute as a link of the page', () => {
    const value = findElement('<img src="/avatars/alice.png">', (element) => element.name === 'img')
    const readLink = createReadLink('https://example.com/alice', undefined)
    const expected = 'https://example.com/avatars/alice.png'

    expect<string | undefined>(readLinkAttribute(value, 'src', readLink)).toBe(expected)
  })

  it('should return undefined for a missing element', () => {
    const readLink = createReadLink('https://example.com/alice', undefined)

    expect(readLinkAttribute(undefined, 'src', readLink)).toBeUndefined()
  })
})

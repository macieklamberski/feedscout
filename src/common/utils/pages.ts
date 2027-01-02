import { DomUtils, parseDocument } from 'htmlparser2'
import { anyWordMatchesAnyOf, isAnyOf, parseJson, type ResolvedUrl, startsWithAnyOf } from 'trousse'
import type { ReadLinkFn } from './links.js'

export type Element = NonNullable<ReturnType<typeof DomUtils.findOne>>

type ParsedPage = {
  document: ReturnType<typeof parseDocument>
  metas: Array<Element>
}

export const readLinkAttribute = (
  element: Element | undefined,
  name: string,
  readLink: ReadLinkFn,
): ResolvedUrl | undefined => {
  return readLink(element?.attribs[name])
}

let lastParsedContent: string | undefined
let lastParsedPage: ParsedPage | undefined

// Every platform handler reads the same page, so the last page is parsed once. Meta tags are
// collected up front because the content-matched handlers each look one up on every page.
export const getParsedPage = (content: string): ParsedPage => {
  if (content === lastParsedContent && lastParsedPage) {
    return lastParsedPage
  }

  const document = parseDocument(content)

  lastParsedContent = content
  lastParsedPage = {
    document,
    metas: DomUtils.getElementsByTagName('meta', document),
  }

  return lastParsedPage
}

// The cache would otherwise hold the last page's DOM until another page is read.
export const releaseParsedPage = (): void => {
  lastParsedContent = undefined
  lastParsedPage = undefined
}

export const findElement = (
  content: string | undefined,
  test: (element: Element) => boolean,
): Element | undefined => {
  if (!content) {
    return
  }

  return DomUtils.findOne(test, getParsedPage(content).document.children) ?? undefined
}

export const findElements = (
  content: string,
  test: (element: Element) => boolean,
): Array<Element> => {
  return DomUtils.findAll(test, getParsedPage(content).document.children)
}

export const findDescendant = (
  element: Element,
  test: (descendant: Element) => boolean,
): Element | undefined => {
  return DomUtils.findOne(test, element.children) ?? undefined
}

export const hasElementWithId = (content: string, id: string): boolean => {
  return DomUtils.getElementById(id, getParsedPage(content).document.children) !== null
}

// Takes any node so a test can check `element.parent`, which may be the document.
export const hasClass = (
  node: Element | Element['parent'] | undefined,
  className: string,
): boolean => {
  if (!node || !('attribs' in node)) {
    return false
  }

  return anyWordMatchesAnyOf(node.attribs.class ?? '', [className])
}

export const getScriptText = (content: string, id: string): string | undefined => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && element.attribs.id === id
  })

  if (!script) {
    return
  }

  return DomUtils.textContent(script)
}

// The url of the page's first script whose src, read through the caller's hooks, matches.
export const findScriptUrl = (
  content: string | undefined,
  readLink: ReadLinkFn,
  isMatch: (scriptUrl: ResolvedUrl) => boolean,
): ResolvedUrl | undefined => {
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    const scriptUrl = readLinkAttribute(element, 'src', readLink)

    return scriptUrl !== undefined && isMatch(scriptUrl)
  })

  return readLinkAttribute(script, 'src', readLink)
}

export const getJsonLd = (content: string): Array<unknown> => {
  const scripts = findElements(content, (element) => {
    return element.name === 'script' && isAnyOf(element.attribs.type, 'application/ld+json')
  })
  const blocks: Array<unknown> = []

  for (const script of scripts) {
    const block = parseJson(DomUtils.textContent(script))

    if (block !== undefined) {
      blocks.push(block)
    }
  }

  return blocks
}

const isMetaWithKey = (element: Element, key: string): boolean => {
  const { name, property } = element.attribs

  if (element.attribs.content === undefined) {
    return false
  }

  return isAnyOf(name, key) || isAnyOf(property, key)
}

// Matches the start of the content value, in any case.
export const hasMetaContent = (content: string, name: string, value: string): boolean => {
  return getParsedPage(content).metas.some((meta) => {
    return isMetaWithKey(meta, name) && startsWithAnyOf(meta.attribs.content, value)
  })
}

export const hasAnyMeta = (content: string, markers: Array<[string, string]>): boolean => {
  return markers.some(([name, value]) => hasMetaContent(content, name, value))
}

export const getMetaContent = (content: string, name: string): string | undefined => {
  return getParsedPage(content).metas.find((meta) => isMetaWithKey(meta, name))?.attribs.content
}

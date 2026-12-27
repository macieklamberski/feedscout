import { DomUtils } from 'htmlparser2'
import { anyWordMatchesAnyOf, collapseWhitespace } from 'trousse'
import { type Element, findElement, findElements, hasClass } from '../common/utils.js'
import type { FeedResult } from './types.js'

// The closest item, h-feed and h-entry around an element.
type Surroundings = {
  item?: Element
  feed?: Element
  entry?: Element
}

const itemClasses = ['h-feed', 'h-entry', 'h-card', 'h-cite']

const readText = (element: Element | undefined): string | undefined => {
  if (!element) {
    return
  }

  return collapseWhitespace(DomUtils.textContent(element))
}

// A page is a feed when an h-feed holds an h-entry, or when two h-entry stand outside any other
// entry. One alone is the page of a single post.
// See: https://microformats.org/wiki/h-feed.
export const readHFeed = (content: string): Pick<FeedResult, 'title'> | undefined => {
  // Parents come before their children, so each element extends what its parent recorded.
  const surroundings = new Map<Element['parent'], Surroundings>()
  const names = new Map<Element, Element>()
  let filledFeed: Element | undefined
  let topEntryCount = 0

  for (const element of findElements(content, () => true)) {
    const { item, feed, entry } = surroundings.get(element.parent) ?? {}
    const isItem = anyWordMatchesAnyOf(element.attribs.class ?? '', itemClasses)
    const isEntry = hasClass(element, 'h-entry')

    if (isEntry && feed && !filledFeed) {
      filledFeed = feed
    }

    if (isEntry && !entry) {
      topEntryCount += 1
    }

    // A p-name belongs to the closest item around it, so the name of an entry is no feed name.
    if (feed && item === feed && !names.has(feed) && hasClass(element, 'p-name')) {
      names.set(feed, element)
    }

    surroundings.set(element, {
      item: isItem ? element : item,
      feed: hasClass(element, 'h-feed') ? element : feed,
      entry: isEntry ? element : entry,
    })
  }

  if (!filledFeed && topEntryCount < 2) {
    return
  }

  const name = filledFeed && names.get(filledFeed)
  const pageTitle = findElement(content, (element) => element.name === 'title')

  return { title: readText(name) ?? readText(pageTitle) }
}

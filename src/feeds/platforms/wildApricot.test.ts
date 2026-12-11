import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import {
  getWildApricotPage,
  isWildApricotHeaders,
  type WildApricotPage,
  wildApricotHandler,
} from './wildApricot.js'

const wildApricotHeaders = new Headers({
  'x-backend-server': 'lwf2wue1d-f9fb',
  'x-lb-server': 'ip-10-11-40-147.wa.local',
})
const blogHtml = `
  <a
    href="https://example.com/news/RSS"
    id="FunctionalBlock1_ctl00_blogPostList_rssLink"
    class="rssFeedLabel"
  >RSS</a>
`
const postHtml = `
  <link
    href="https://example.com/page-18010/RSS"
    rel="alternate"
    type="application/rss+xml"
  />
  <a
    id="FunctionalBlock1_ctl00_blogPostView_title_backLink"
    href="https://example.com/news"
  >Back to list</a>
`
const eventsListHtml = `
  <a
    href="https://example.com/Events/RSS"
    id="FunctionalBlock1_ctl00_eventPageViewBase_ctl00_ctl00_eventListViewSwitcher_genericPageHeader_rssLink"
    class="rssFeedLabel"
  >RSS</a>
  <a
    id="FunctionalBlock1_ctl00_eventPageViewBase_ctl00_ctl00_eventListViewSwitcher_calendarModeLink"
    class="calendarModeLink"
    href="https://example.com/Events?EventViewMode=1&amp;EventListViewMode=2"
  >Calendar</a>
`
const eventsCalendarHtml = `
  <a
    id="FunctionalBlock1_ctl00_eventPageViewBase_ctl00_ctl00_eventListViewSwitcher_listModeLink"
    class="listModeLink"
    href="https://example.com/Events?EventViewMode=1&amp;EventListViewMode=1"
  >List</a>
`
const blogFeeds: Array<DiscoverUriEntry> = [
  { uri: 'https://example.com/news/RSS', hint: { key: 'wild-apricot:blog', label: 'Blog' } },
]
const eventsFeeds: Array<DiscoverUriEntry> = [
  { uri: 'https://example.com/Events/RSS', hint: { key: 'wild-apricot:events', label: 'Events' } },
]

describe('isWildApricotHeaders', () => {
  it('should return true for the load balancer header', () => {
    expect(isWildApricotHeaders(wildApricotHeaders)).toBe(true)
  })

  it('should return false for a load balancer outside Wild Apricot', () => {
    const headers = new Headers({ 'x-lb-server': 'lb-01.example.com' })

    expect(isWildApricotHeaders(headers)).toBe(false)
  })

  it('should return false without the header', () => {
    expect(isWildApricotHeaders(new Headers())).toBe(false)
  })
})

describe('getWildApricotPage', () => {
  it('should return the feed of a blog page', () => {
    const expected: WildApricotPage = { kind: 'blog', feedUrl: 'https://example.com/news/RSS' }

    expect(getWildApricotPage('https://example.com/news/', blogHtml)).toEqual(expected)
  })

  it('should return the blog of a post page', () => {
    const expected: WildApricotPage = { kind: 'post', blogUrl: 'https://example.com/news' }

    expect(getWildApricotPage('https://example.com/news/12345678', postHtml)).toEqual(expected)
  })

  it('should return the events page in the list view', () => {
    const expected: WildApricotPage = {
      kind: 'events',
      eventsUrl: 'https://example.com/Events?EventViewMode=1&EventListViewMode=2',
    }

    expect(getWildApricotPage('https://example.com/events', eventsListHtml)).toEqual(expected)
  })

  it('should return the events page in the calendar view', () => {
    const expected: WildApricotPage = {
      kind: 'events',
      eventsUrl: 'https://example.com/Events?EventViewMode=1&EventListViewMode=1',
    }

    expect(getWildApricotPage('https://example.com/Events/', eventsCalendarHtml)).toEqual(expected)
  })

  it('should return undefined for a page without a blog or events module', () => {
    const value = '<a href="https://example.com/Events" title="Events">Events</a>'

    expect(getWildApricotPage('https://example.com/', value)).toBeUndefined()
  })

  it('should return undefined without content', () => {
    expect(getWildApricotPage('https://example.com/', undefined)).toBeUndefined()
  })

  it('should return undefined for a back link that does not parse', () => {
    const value = `
      <a
        id="FunctionalBlock1_ctl00_blogPostView_title_backLink"
        href="https://exa mple.com/news"
      >Back to list</a>
    `

    expect(getWildApricotPage('https://example.com/news/12345678', value)).toBeUndefined()
  })

  it('should return undefined for a feed link that does not parse', () => {
    const value = blogHtml.replace('https://example.com/news/RSS', 'https://exa mple.com/news/RSS')

    expect(getWildApricotPage('https://example.com/news/', value)).toBeUndefined()
  })

  it('should return undefined for an events link that does not parse', () => {
    const value = eventsCalendarHtml.replace(
      'https://example.com/Events',
      'https://exa mple.com/Events',
    )

    expect(getWildApricotPage('https://example.com/Events/', value)).toBeUndefined()
  })
})

describe('wildApricotHandler', () => {
  describe('match', () => {
    it('should match a Wild Apricot blog page', () => {
      const value = 'https://example.com/news/'

      const isMatch = wildApricotHandler.match(value, {
        content: blogHtml,
        headers: wildApricotHeaders,
      })

      expect(isMatch).toBe(true)
    })

    it('should not match a Wild Apricot page without a module', () => {
      const value = 'https://example.com/'

      const isMatch = wildApricotHandler.match(value, {
        content: '<html></html>',
        headers: wildApricotHeaders,
      })

      expect(isMatch).toBe(false)
    })

    it('should not match the same markup without the header', () => {
      const isMatch = wildApricotHandler.match('https://example.com/news/', {
        content: blogHtml,
        headers: new Headers(),
      })

      expect(isMatch).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the blog feed on a blog page', () => {
      const entries = wildApricotHandler.resolve('https://example.com/news/', { content: blogHtml })

      expect(entries).toEqual(blogFeeds)
    })

    it('should return the blog feed on a post page', () => {
      const value = 'https://example.com/news/12345678'

      expect(wildApricotHandler.resolve(value, { content: postHtml })).toEqual(blogFeeds)
    })

    it('should return the blog feed on a post page whose back link ends in a slash', () => {
      const value = 'https://example.com/news/12345678'
      const content = `
        <a
          id="FunctionalBlock1_ctl00_blogPostView_title_backLink"
          href="/news/"
        >Back to list</a>
      `

      expect(wildApricotHandler.resolve(value, { content })).toEqual(blogFeeds)
    })

    it('should return the site root feed on a post page linking back to the site root', () => {
      const value = 'https://example.com/news/12345678'
      const content = `
        <a
          id="FunctionalBlock1_ctl00_blogPostView_title_backLink"
          href="https://example.com/"
        >Back to list</a>
      `
      const expected: Array<DiscoverUriEntry> = [
        { uri: 'https://example.com/RSS', hint: { key: 'wild-apricot:blog', label: 'Blog' } },
      ]

      expect(wildApricotHandler.resolve(value, { content })).toEqual(expected)
    })

    it('should return the events feed on an events page', () => {
      const value = 'https://example.com/events'

      expect(wildApricotHandler.resolve(value, { content: eventsListHtml })).toEqual(eventsFeeds)
    })

    it('should return empty array without content', () => {
      expect(wildApricotHandler.resolve('https://example.com/news/', {})).toHaveLength(0)
    })
  })

  describe('getFeedHint', () => {
    it('should return the page hint for a page feed under its friendly path', () => {
      const value = 'https://alice.wildapricot.org/news/RSS'
      const expected: DiscoverUriHint = { key: 'wild-apricot:page', label: 'Page feed' }

      expect(wildApricotHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a page feed under its friendly path as itself', async () => {
      const value = 'http://alice.wildapricot.org/news/RSS'
      const hint: DiscoverUriHint = { key: 'wild-apricot:page', label: 'Page feed' }
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [wildApricotHandler],
        baseUrl: value,
      })
      const expected: Array<DiscoverUriEntry> = [{ uri: value, hint }]

      expect(result).toEqual(expected)
    })
  })
})

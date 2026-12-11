import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { chambermasterHandler, isChambermasterHeaders } from './chambermaster.js'

const chambermasterHeaders = new Headers({ 'x-source': 'cmdotnetJYPM06' })
const otherHeaders = new Headers({ 'x-powered-by': 'ASP.NET' })

describe('isChambermasterHeaders', () => {
  it('should return true for the cmdotnet source header', () => {
    expect(isChambermasterHeaders(chambermasterHeaders)).toBe(true)
  })

  it('should return false for another source header', () => {
    expect(isChambermasterHeaders(new Headers({ 'x-source': 'origin' }))).toBe(false)
  })

  it('should return false without the source header', () => {
    expect(isChambermasterHeaders(otherHeaders)).toBe(false)
  })
})

describe('chambermasterHandler', () => {
  describe('match', () => {
    it('should match a ChamberMaster page', () => {
      const value = 'https://business.example.com/events'

      expect(chambermasterHandler.match(value, { headers: chambermasterHeaders })).toBe(true)
    })

    it('should not match without headers', () => {
      const isMatch = chambermasterHandler.match('https://business.example.com/events', {
        content: '',
      })

      expect(isMatch).toBe(false)
    })

    it('should not match another server', () => {
      const value = 'https://business.example.com/events'

      expect(chambermasterHandler.match(value, { headers: otherHeaders })).toBe(false)
    })

    it('should not match a page without feeds', () => {
      const value = 'https://www.example.com/about'

      expect(chambermasterHandler.match(value, { headers: chambermasterHeaders })).toBe(false)
    })

    it('should not match the root', () => {
      const value = 'https://www.example.com/'

      expect(chambermasterHandler.match(value, { headers: chambermasterHeaders })).toBe(false)
    })

    it('should not match a page on a platform subdomain', () => {
      const value = 'https://examplechamber.memberzone.com/events'

      expect(chambermasterHandler.match(value, { headers: chambermasterHeaders })).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return empty array for a page without feeds', () => {
      expect(chambermasterHandler.resolve('https://www.example.com/about', {})).toHaveLength(0)
    })

    it('should return the event feeds for the events page', () => {
      const value = 'https://business.example.com/events/calendar'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://business.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep the page origin on a gochambermaster.com preview host', () => {
      const value = 'https://examplechamber.preview.gochambermaster.com/jobs'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://examplechamber.preview.gochambermaster.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the member feeds for the directory page', () => {
      const value = 'https://business.example.com/list'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://business.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://business.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the jobs feed for the jobs page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://members.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve('https://members.example.com/jobs', {})).toEqual(expected)
    })

    it('should return the coupons feed for the hot deals page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://members.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve('https://members.example.com/hotdeals', {})).toEqual(
        expected,
      )
    })

    it('should return the market items feed for the marketspace page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://members.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve('https://members.example.com/marketspace', {})).toEqual(
        expected,
      )
    })

    it('should return the news releases feed for the news page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://members.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://members.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
      ]

      expect(chambermasterHandler.resolve('https://members.example.com/news', {})).toEqual(expected)
    })

    it('should return the deals feed for the member to member deals page', () => {
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.example.com/Feed/rss/NewM2MDeals.rss',
          hint: { key: 'chambermaster:new-m2m-deals', label: 'New member to member deals' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/UpcomingEvents.rss',
          hint: { key: 'chambermaster:upcoming-events', label: 'Upcoming events' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewEvents.rss',
          hint: { key: 'chambermaster:new-events', label: 'New events' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/FeaturedEvents.rss',
          hint: { key: 'chambermaster:featured-events', label: 'Featured events' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewMembers.rss',
          hint: { key: 'chambermaster:new-members', label: 'New members' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/FeaturedMembers.rss',
          hint: { key: 'chambermaster:featured-members', label: 'Featured members' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewJobs.rss',
          hint: { key: 'chambermaster:new-jobs', label: 'New jobs' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewCoupons.rss',
          hint: { key: 'chambermaster:new-coupons', label: 'New coupons' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewMarketItems.rss',
          hint: { key: 'chambermaster:new-market-items', label: 'New marketplace items' },
        },
        {
          uri: 'https://www.example.com/Feed/rss/NewsReleases.rss',
          hint: { key: 'chambermaster:news-releases', label: 'News releases' },
        },
      ]

      expect(chambermasterHandler.resolve('https://www.example.com/MemberToMember/', {})).toEqual(
        expected,
      )
    })
  })

  describe('getFeedHint', () => {
    it('should return the upcoming events hint for a feed on memberzone.com', () => {
      const value = 'https://examplechamber.memberzone.com/Feed/rss/UpcomingEvents.rss'
      const expected: DiscoverUriHint = {
        key: 'chambermaster:upcoming-events',
        label: 'Upcoming events',
      }

      expect(chambermasterHandler.getFeedHint?.(value)).toEqual(expected)
    })

    it('should return the new products hint for a new products feed', () => {
      const value = 'https://examplechamber.chambermaster.com/store/newproducts/rss'
      const expected: DiscoverUriHint = { key: 'chambermaster:new-products', label: 'New products' }

      expect(chambermasterHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a new members feed on memberzone.com as itself', async () => {
      const value = 'http://examplechamber.memberzone.com/Feed/rss/NewMembers.rss'
      const expected: Array<DiscoverUriEntry> = [
        { uri: value, hint: { key: 'chambermaster:new-members', label: 'New members' } },
      ]
      const result = await discoverUrisFromPlatform(undefined, undefined, {
        ...defaultPlatformOptions,
        handlers: [chambermasterHandler],
        baseUrl: value,
      })

      expect(result).toEqual(expected)
    })
  })
})

import { describe, expect, it } from 'bun:test'
import type { DiscoverRef, FetchFn } from '../common/types.js'
import { createEnrichFeedFn } from './enrich.js'
import type { FeedEnricher } from './types.js'

const aliceRef: DiscoverRef = {
  platform: 'example',
  id: 'alice',
  url: 'https://alice.example.com/',
}

const fetchFn: FetchFn = (url) => {
  return { url, body: '', headers: new Headers(), status: 200 }
}

describe('createEnrichFeedFn', () => {
  it('should return the URIs of the enricher that answers the ref', async () => {
    const enricher: FeedEnricher = (ref) => [`https://feeds.example.com/${ref.id}`]
    const enrichFn = createEnrichFeedFn({ enrichers: [enricher], fetchFn })

    expect(await enrichFn(aliceRef)).toEqual(['https://feeds.example.com/alice'])
  })

  it('should answer a Simplecast ref with the default enrichers', async () => {
    const responses: Record<string, string> = {
      'https://api.simplecast.com/sites/search': '{"podcast":{"id":"abc"}}',
      'https://api.simplecast.com/podcasts/abc': '{"feed_url":"https://feeds.simplecast.com/Ab1"}',
    }
    const simplecastFetchFn: FetchFn = (url) => {
      return { url, body: responses[url] ?? '', headers: new Headers(), status: 200 }
    }
    const ref: DiscoverRef = {
      platform: 'simplecast',
      id: 'alice',
      url: 'https://alice.simplecast.com/',
    }
    const enrichFn = createEnrichFeedFn({ fetchFn: simplecastFetchFn })

    expect(await enrichFn(ref)).toEqual(['https://feeds.simplecast.com/Ab1'])
  })
})

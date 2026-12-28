export type FeedResult = {
  format: 'rss' | 'atom' | 'json' | 'rdf' | 'json-ld'
  title?: string
  description?: string
  siteUrl?: string
}

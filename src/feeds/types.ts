export type FeedResult = {
  format: 'rss' | 'atom' | 'json' | 'rdf' | 'h-feed'
  title?: string
  description?: string
  siteUrl?: string
}

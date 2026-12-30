---
title: "Customization: Data Fetching"
---

# Customize Data Fetching

By default, Feedscout uses native `fetch` to perform HTTP requests. You can use any HTTP client by providing a custom `fetchFn` that handles requests and returns responses. The same function works for favicon enrichers, which can send a POST with a body, so pass the method and body through.

Below are copy-paste examples for popular HTTP clients. See the [`FetchFn`](/reference/types#fetchfn) type for the full interface.

## Request Headers

Discovery passes an `Accept` header in `options.headers` when it fetches the input page, the site of a feed and each candidate URL: an HTML-first one for a page and one that prefers the format being discovered for a candidate. Hub discovery fetches its input with a feed-first `Accept` that takes HTML after the feed types, since its input is usually a feed. A platform handler or a favicon enricher can fetch without one, and the default `fetchFn` then sends the HTML-first `Accept`, since some servers answer a page with its feed for `*/*` and answer a request with no `Accept` with 403. A custom `fetchFn` should forward `options.headers`, as every example below does. One that drops them sends its client's default `Accept`, and a server can then answer with a different page or refuse the request.

## Time Limit

The default `fetchFn` gives up on a request after 30 seconds, its redirects and its body included. An input page that takes longer is reported to `onError`, and a candidate URL becomes an invalid result with the error. A site that takes longer needs a custom `fetchFn` with a longer limit. A custom `fetchFn` has no limit unless it sets one.

## Redirects

The default `fetchFn` follows redirects itself and lists each one in the response's `redirects` field. Feedscout reads that list to decide which URL a result gets. A 301 or 308 is a permanent move, so the target replaces the URL that was requested. A 302, 303 or 307 is temporary, so the result keeps the URL from before that redirect.

A custom `fetchFn` can fill `redirects` the same way. Each entry holds the URL that was requested and the status it answered with, in the order they happened. The final URL goes in `url`, not in the list:

```typescript
{
  url: 'https://cdn.example.com/feed.xml',
  redirects: [
    { url: 'https://example.com/feed', status: 301 },
    { url: 'https://example.com/feed.xml', status: 302 },
  ],
  // The status, headers and body of the final response.
}
```

The result gets `https://example.com/feed.xml` here. Leave `redirects` out when your HTTP client does not report the statuses, and the result gets the final `url`. An empty list says there was no redirect.

::: details In a browser
`fetch` hides the status and target of a redirect it does not follow. Results then get the final URL, whatever the redirect status was.
:::

## Axios

[Axios](https://axios-http.com) throws errors for non-2xx responses by default. Use `validateStatus: () => true` to prevent this, since Feedscout handles HTTP errors internally. Set `responseType: 'text'` as well, so Axios does not parse JSON Feed responses into objects.

```typescript
import axios from 'axios'
import type { FetchFn } from 'feedscout'

const axiosFetch: FetchFn = async (url, options) => {
  const response = await axios({
    url,
    method: options?.method ?? 'GET',
    headers: options?.headers,
    data: options?.body,
    responseType: 'text',
    validateStatus: () => true,
  })

  return {
    headers: new Headers(response.headers as Record<string, string>),
    body: response.data,
    url: response.request?.res?.responseUrl ?? url,
    status: response.status,
  }
}

const feeds = await discoverFeeds('https://example.com', {
  fetchFn: axiosFetch,
})
```

To use a configured Axios instance:

```typescript
const client = axios.create({
  timeout: 5000,
  headers: { 'User-Agent': 'MyApp/1.0' },
})

const axiosFetch: FetchFn = async (url, options) => {
  const response = await client({
    url,
    method: options?.method ?? 'GET',
    headers: options?.headers,
    data: options?.body,
    responseType: 'text',
    validateStatus: () => true,
  })

  return {
    headers: new Headers(response.headers as Record<string, string>),
    body: response.data,
    url: response.request?.res?.responseUrl ?? url,
    status: response.status,
  }
}
```

## Got

[Got](https://github.com/sindresorhus/got) throws errors for non-2xx responses by default. Use `throwHttpErrors: false` to prevent this.

```typescript
import got from 'got'
import type { FetchFn } from 'feedscout'

const gotFetch: FetchFn = async (url, options) => {
  const response = await got(url, {
    method: options?.method ?? 'GET',
    headers: options?.headers,
    body: options?.body,
    throwHttpErrors: false,
  })

  return {
    headers: new Headers(response.headers as Record<string, string>),
    body: response.body,
    url: response.url,
    status: response.statusCode,
  }
}

const feeds = await discoverFeeds('https://example.com', {
  fetchFn: gotFetch,
})
```

## Ky

[Ky](https://github.com/sindresorhus/ky) is a fetch wrapper that throws errors for non-2xx responses by default. Use `throwHttpErrors: false` to prevent this.

```typescript
import ky from 'ky'
import type { FetchFn } from 'feedscout'

const kyFetch: FetchFn = async (url, options) => {
  const response = await ky(url, {
    method: options?.method ?? 'GET',
    headers: options?.headers,
    body: options?.body,
    throwHttpErrors: false,
  })

  return {
    headers: response.headers,
    body: await response.text(),
    url: response.url,
    status: response.status,
  }
}

const feeds = await discoverFeeds('https://example.com', {
  fetchFn: kyFetch,
})
```

## Native Fetch with Customizations

To customize the default fetch behavior (e.g., add headers or credentials):

```typescript
import type { FetchFn } from 'feedscout'

const customFetch: FetchFn = async (url, options) => {
  const response = await fetch(url, {
    method: options?.method ?? 'GET',
    headers: {
      'User-Agent': 'MyApp/1.0',
      ...options?.headers,
    },
    body: options?.body,
    credentials: 'include',
  })

  return {
    headers: response.headers,
    body: await response.text(),
    url: response.url,
    status: response.status,
  }
}

const feeds = await discoverFeeds('https://example.com', {
  fetchFn: customFetch,
})
```

## When to Use Custom HTTP Clients

Use a custom `fetchFn` when you need:

- **Consistent HTTP client**: Use the same library across your app.
- **Custom configuration**: Timeouts, proxies, retry logic.
- **Request interceptors**: Logging, authentication, caching.
- **Environment compatibility**: Some runtimes may not support native fetch.

## Requests to Unsafe Addresses

Feedscout fetches the URLs a page names, and it does not check where they lead. A link, a `Link` header or a redirect can point at `localhost`, a private network address or a cloud metadata endpoint, and each one reaches `fetchFn` unchanged.

On a server that discovers feeds for URLs its users submit, check the address in `fetchFn`. Resolve the host, refuse loopback, private and link-local addresses, and run the same check on every redirect. Feedscout sets no limit on response size, so that belongs in `fetchFn` too.

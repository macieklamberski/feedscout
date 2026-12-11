import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import type { GiteaPage, GiteaUrl } from './gitea.js'
import { getGiteaPage, giteaHandler, parseGiteaUrl } from './gitea.js'

const giteaSubPathHtml = `
  <script type="application/json" id="global-window-config">{"appSubUrl":"/gitea","appUrl":"https://example.org/gitea/"}</script>
`

const forgejoSubPathHtml = `
  <script>
    window.config = {
      appUrl: 'https:\\/\\/example.org\\/gitea\\/',
      appSubUrl: '\\/gitea',
    };
  </script>
`

const forgejoHtml = `
  <script>
    window.config = {
      appUrl: 'https:\\/\\/example.org\\/',
      appSubUrl: '',
      assetVersionEncoded: encodeURIComponent('17.0.2~gitea-1.22.0'),
    };
  </script>
`

const giteaHtml = `
  <script type="application/json" id="global-window-config">{"appSubUrl":"","appUrl":"https://example.org/","assetUrlPrefix":"/assets"}</script>
`

const grafanaHtml = `
  <script>
    window.grafanaBootData = {
      settings: {"appUrl":"https://example.org/","appSubUrl":""},
    };
  </script>
`

describe('parseGiteaUrl', () => {
  it('should return the user for a user page', () => {
    const expected: GiteaUrl = { kind: 'user', owner: 'forgejo' }

    expect(parseGiteaUrl('https://codeberg.org/forgejo')).toEqual(expected)
  })

  it('should return the repo for a repo page', () => {
    const expected: GiteaUrl = { kind: 'repo', owner: 'forgejo', repo: 'forgejo' }

    expect(parseGiteaUrl('https://codeberg.org/forgejo/forgejo')).toEqual(expected)
  })

  it('should return the repo for a repo subpage', () => {
    const expected: GiteaUrl = { kind: 'repo', owner: 'forgejo', repo: 'forgejo' }

    expect(parseGiteaUrl('https://codeberg.org/forgejo/forgejo/issues')).toEqual(expected)
  })

  it('should return the branch path for a branch page', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/src/branch/main'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'main',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the branch and file path for a file page', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/src/branch/forgejo/docs/README.md'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'forgejo/docs/README.md',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the branch path for a commit history page', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/commits/branch/forgejo'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'forgejo',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the branch and file path for a file history page', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/commits/branch/forgejo/README.md'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'forgejo/README.md',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should keep a branch name with a slash whole', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/src/branch/v11.0/forgejo'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'v11.0/forgejo',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the branch path for capitalized route segments', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/Src/Branch/main'
    const expected: GiteaUrl = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      branchPath: 'main',
    }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the repo without a branch path for a tag page', () => {
    const value = 'https://codeberg.org/forgejo/forgejo/src/tag/v11.0.0'
    const expected: GiteaUrl = { kind: 'repo', owner: 'forgejo', repo: 'forgejo' }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should return the repo on any host', () => {
    const expected: GiteaUrl = { kind: 'repo', owner: 'owner', repo: 'project' }

    expect(parseGiteaUrl('https://git.example.org/owner/project')).toEqual(expected)
  })

  const userRouteValues: Array<string> = [
    'https://codeberg.org/forgejo.rss',
    'https://codeberg.org/forgejo.atom',
    'https://codeberg.org/forgejo.keys',
    'https://codeberg.org/forgejo.gpg',
    'https://codeberg.org/forgejo.png',
  ]

  it.each(userRouteValues)('should strip the user route suffix from %s', (value) => {
    const expected: GiteaUrl = { kind: 'user', owner: 'forgejo' }

    expect(parseGiteaUrl(value)).toEqual(expected)
  })

  it('should strip the user route suffix in another case', () => {
    const expected: GiteaUrl = { kind: 'user', owner: 'forgejo' }

    expect(parseGiteaUrl('https://codeberg.org/forgejo.RSS')).toEqual(expected)
  })

  it('should keep dots in a username', () => {
    const expected: GiteaUrl = { kind: 'user', owner: 'a.smith' }

    expect(parseGiteaUrl('https://codeberg.org/a.smith')).toEqual(expected)
  })

  it('should keep dots in the username of a repo page', () => {
    const expected: GiteaUrl = { kind: 'repo', owner: 'a.smith', repo: 'notes' }

    expect(parseGiteaUrl('https://codeberg.org/a.smith/notes')).toEqual(expected)
  })

  it('should return undefined for a route suffix without a user', () => {
    expect(parseGiteaUrl('https://codeberg.org/.rss')).toBeUndefined()
  })

  it('should return undefined for the instance root', () => {
    expect(parseGiteaUrl('https://codeberg.org/')).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(parseGiteaUrl('not-a-url')).toBeUndefined()
  })
})

describe('getGiteaPage', () => {
  it('should return the repo from the origin root without content', () => {
    const value = 'https://codeberg.org/forgejo/forgejo'
    const expected: GiteaPage = {
      kind: 'repo',
      owner: 'forgejo',
      repo: 'forgejo',
      base: [],
    }

    expect(getGiteaPage(value, undefined)).toEqual(expected)
  })

  it('should read the sub-path from the Gitea window config', () => {
    const value = 'https://example.org/gitea/owner/project'
    const expected: GiteaPage = {
      kind: 'repo',
      owner: 'owner',
      repo: 'project',
      base: ['gitea'],
    }

    expect(getGiteaPage(value, giteaSubPathHtml)).toEqual(expected)
  })

  it('should read the escaped sub-path from the Forgejo window config', () => {
    const value = 'https://example.org/gitea/owner'
    const expected: GiteaPage = { kind: 'user', owner: 'owner', base: ['gitea'] }

    expect(getGiteaPage(value, forgejoSubPathHtml)).toEqual(expected)
  })

  it('should return undefined for the root of an install under a sub-path', () => {
    expect(getGiteaPage('https://example.org/gitea/', giteaSubPathHtml)).toBeUndefined()
  })

  it('should return undefined for a path outside the sub-path', () => {
    expect(getGiteaPage('https://example.org/gitea2/owner', giteaSubPathHtml)).toBeUndefined()
  })

  it('should return undefined for an invalid URL', () => {
    expect(getGiteaPage('not-a-url', giteaSubPathHtml)).toBeUndefined()
  })
})

describe('giteaHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://codeberg.org/forgejo'],
      [true, 'https://www.codeberg.org/forgejo'],
      [true, 'https://gitea.com/gitea'],
      [true, 'https://www.gitea.com/gitea'],
      [false, 'https://example.org/user/repo'],
      [false, 'https://example.com/owner'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(giteaHandler.match(url, {})).toBe(expected)
    })

    it('should match a self-hosted instance by the session cookie', () => {
      const value = 'https://git.example.org/owner/project'
      const headers = new Headers({ 'set-cookie': 'i_like_gitea=abc123; Path=/; HttpOnly' })

      expect(giteaHandler.match(value, { headers })).toBe(true)
    })

    it('should not match a self-hosted instance without the cookie', () => {
      const value = 'https://git.example.org/owner/project'
      const headers = new Headers({ 'set-cookie': 'session=abc123; Path=/' })

      expect(giteaHandler.match(value, { headers })).toBe(false)
      expect(giteaHandler.match(value, {})).toBe(false)
    })

    it('should match a renamed session cookie', () => {
      const value = 'https://git.example.org/owner/project'
      const headers = new Headers({ 'set-cookie': 'example-gitea=abc123; Path=/' })

      expect(giteaHandler.match(value, { headers })).toBe(true)
    })

    it('should not match a cookie whose name only starts with the marker', () => {
      const value = 'https://git.example.org/owner/project'
      const headers = new Headers({ 'set-cookie': 'gitea_theme=dark; Path=/' })

      expect(giteaHandler.match(value, { headers })).toBe(false)
    })

    it('should not match the root of an install under a sub-path', () => {
      const value = 'https://example.org/gitea/'
      const headers = new Headers({ 'set-cookie': 'i_like_gitea=abc123; Path=/gitea' })

      expect(giteaHandler.match(value, { content: giteaSubPathHtml, headers })).toBe(false)
    })

    it('should not match the marker inside a cookie value', () => {
      const value = 'https://git.example.org/owner/project'
      const headers = new Headers({ 'set-cookie': 'session=i_like_gitea=abc123; Path=/' })

      expect(giteaHandler.match(value, { headers })).toBe(false)
    })

    it('should match a self-hosted Forgejo page by the window config', () => {
      const value = 'https://example.org/owner'

      expect(giteaHandler.match(value, { content: forgejoHtml, headers: new Headers() })).toBe(true)
    })

    it('should match a self-hosted Gitea page by the JSON window config', () => {
      const value = 'https://example.org/owner/project'

      expect(giteaHandler.match(value, { content: giteaHtml, headers: new Headers() })).toBe(true)
    })

    it('should not match another app whose config names appSubUrl', () => {
      const value = 'https://example.org/d/000000012/home'

      expect(giteaHandler.match(value, { content: grafanaHtml, headers: new Headers() })).toBe(
        false,
      )
    })
  })

  describe('resolve', () => {
    it('should keep the plus of a file path as the page writes it', async () => {
      const value = 'https://codeberg.org/alice/repo/src/branch/main/c+plus.md'
      const expected: DiscoverUriEntry = {
        uri: 'https://codeberg.org/alice/repo/atom/branch/main/c+plus.md',
        hint: { key: 'gitea:file-history', label: 'File history', format: 'atom' },
      }
      const [filePathFeed] = await giteaHandler.resolve(value, {})

      expect(filePathFeed).toEqual(expected)
    })

    it('should return activity feed for user page', () => {
      const value = 'https://codeberg.org/forgejo'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://codeberg.org/forgejo.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return releases, tags, and activity feeds for repo page', () => {
      const value = 'https://codeberg.org/forgejo/forgejo'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.atom',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.rss',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.atom',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.rss',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return feeds for gitea.com', () => {
      const value = 'https://gitea.com/gitea/go-sdk'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://gitea.com/gitea/go-sdk/releases.atom',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://gitea.com/gitea/go-sdk/releases.rss',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://gitea.com/gitea/go-sdk/tags.atom',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'atom' },
        },
        {
          uri: 'https://gitea.com/gitea/go-sdk/tags.rss',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'rss' },
        },
        {
          uri: 'https://gitea.com/gitea/go-sdk.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://gitea.com/gitea/go-sdk.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the branch commits feed first for a branch page', () => {
      const value = 'https://codeberg.org/forgejo/forgejo/src/branch/forgejo'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://codeberg.org/forgejo/forgejo/atom/branch/forgejo',
          hint: { key: 'gitea:branch-commits', label: 'Branch commits', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/rss/branch/forgejo',
          hint: { key: 'gitea:branch-commits', label: 'Branch commits', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.atom',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.rss',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.atom',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.rss',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the file history feed first for a file page', () => {
      const value = 'https://codeberg.org/forgejo/forgejo/src/branch/forgejo/README.md'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://codeberg.org/forgejo/forgejo/atom/branch/forgejo/README.md',
          hint: { key: 'gitea:file-history', label: 'File history', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/rss/branch/forgejo/README.md',
          hint: { key: 'gitea:file-history', label: 'File history', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.atom',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/releases.rss',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.atom',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo/tags.rss',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'rss' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://codeberg.org/forgejo/forgejo.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('resolve under a sub-path', () => {
    it('should build the feeds from the install root', () => {
      const value = 'https://example.org/gitea/owner/project'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://example.org/gitea/owner/project/releases.atom',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'atom' },
        },
        {
          uri: 'https://example.org/gitea/owner/project/releases.rss',
          hint: { key: 'gitea:releases', label: 'Releases', format: 'rss' },
        },
        {
          uri: 'https://example.org/gitea/owner/project/tags.atom',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'atom' },
        },
        {
          uri: 'https://example.org/gitea/owner/project/tags.rss',
          hint: { key: 'gitea:tags', label: 'Tags', format: 'rss' },
        },
        {
          uri: 'https://example.org/gitea/owner/project.atom',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'atom' },
        },
        {
          uri: 'https://example.org/gitea/owner/project.rss',
          hint: { key: 'gitea:activity', label: 'Activity', format: 'rss' },
        },
      ]

      expect(giteaHandler.resolve(value, { content: giteaSubPathHtml })).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the releases hint for a feed on www', () => {
      const value = 'https://www.codeberg.org/forgejo/forgejo/releases.atom'
      const expected: DiscoverUriHint = { key: 'gitea:releases', label: 'Releases', format: 'atom' }

      expect(giteaHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a branch commits feed as itself', async () => {
      const value = 'https://gitea.com/carol/tea/atom/branch/print-issue-label'
      const options = {
        ...defaultPlatformOptions,
        handlers: [giteaHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: value,
          hint: { key: 'gitea:branch-commits', label: 'Branch commits', format: 'atom' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})

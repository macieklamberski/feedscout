---
title: CLI
---

# CLI

Feedscout ships a `feedscout` command that runs the discover functions from a terminal and prints the URLs it finds, one per line. It is useful for checking what a site exposes before writing any code, or for scripting discovery in a shell.

## Usage

Run it without installing:

::: code-group

```bash [npm]
npx feedscout feeds https://example.com
```

```bash [yarn]
yarn dlx -p feedscout -p feedsmith feedscout feeds https://example.com
```

```bash [pnpm]
pnpm dlx feedscout feeds https://example.com
```

```bash [bun]
bunx feedscout feeds https://example.com
```

:::

Or install the package and call `feedscout` directly:

```bash
feedscout <command> <url> [options]
```

## Commands

Each command calls one discover function with the given URL.

| Command | Function | Methods |
|---------|----------|---------|
| `feeds` | [`discoverFeeds`](/reference/discover-feeds) | `platform`, `html`, `headers`, `guess` |
| `blogrolls` | [`discoverBlogrolls`](/reference/discover-blogrolls) | `html`, `headers`, `guess` |
| `favicons` | [`discoverFavicons`](/reference/discover-favicons) | `platform`, `feed`, `html`, `headers`, `guess` |
| `hubs` | [`discoverHubs`](/reference/discover-hubs) | `headers`, `feed`, `html` |

## Options

Most flags map to an option of the discover function.

| Flag | Option | Description |
|------|--------|-------------|
| `--methods <list>` | `methods` | Comma-separated methods, from the command's list above |
| `--concurrency <n>` | `concurrency` | Max parallel validations, a positive integer |
| `--stop-on-first` | `stopOnFirstResult` | Stop after the first valid result |
| `--stop-on-first-method` | `stopOnFirstMethod` | Stop after the first method with results |
| `--include-invalid` | `includeInvalid` | Include invalid results, on stderr without `--json` |
| `--json` | | Print the full results as JSON |
| `-h`, `--help` | | Show help |

`hubs` accepts only `--methods` and `--json`. The other flags print a warning and the run continues without them.

## Output

Stdout gets one URL per line and nothing else, so the output can be piped to other tools:

```bash
npx feedscout feeds https://example.com | xargs -n 1 curl -O
```

`hubs` prints the hub addresses. The topic each hub is announced for, which a subscription request needs, is only in the JSON output.

Everything else goes to stderr: progress while discovery runs in a terminal, warnings, a message when nothing is found, and errors that discovery reports through [`onError`](/reference/types#discoveronerrorfn), such as an input URL that cannot be fetched.

With `--include-invalid`, stdout still gets only the valid URLs. Each invalid one goes to stderr as an `Invalid: <url>` line.

### JSON

With `--json`, stdout gets a JSON array in the same shape the discover function returns. When nothing is found, it is an empty array. With `--include-invalid`, invalid results are in the array too, with `isValid` set to `false`, and an `error` is printed as its message.

```bash
npx feedscout feeds https://example.com --json | jq -r '.[].title'
```

## Examples

Find feeds using only the HTML and headers methods:

```bash
npx feedscout feeds https://example.com --methods html,headers

# https://example.com/feed.xml
```

Get the details of each feed:

```bash
npx feedscout feeds https://example.com --methods html,headers --json

# [
#   {
#     "url": "https://example.com/feed.xml",
#     "isValid": true,
#     "format": "rss",
#     "title": "Example Blog",
#     "siteUrl": "https://example.com/",
#     "method": "html"
#   }
# ]
```

Get the first favicon and stop:

```bash
npx feedscout favicons https://example.com --stop-on-first

# https://example.com/apple-touch-icon.png
```

Find the WebSub hub of a feed, with the topic to subscribe to:

```bash
npx feedscout hubs https://example.com/feed.xml --json

# [
#   {
#     "hub": "https://pubsubhubbub.appspot.com/",
#     "topic": "https://example.com/feed.xml"
#   }
# ]
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | At least one valid result was found |
| `1` | Nothing was found, every result is invalid, or the input URL could not be fetched |
| `2` | Wrong arguments: a missing or unknown command, a missing URL, an extra argument, an unknown flag or method, or a bad `--concurrency` |

When the input URL cannot be fetched, the methods that need only the URL still run. What they find is printed, and the exit code is `1`.

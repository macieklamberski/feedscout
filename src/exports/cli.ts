import { type ParseArgsConfig, parseArgs } from 'node:util'
import { t } from 'trousse'
import { discoverBlogrolls } from '../blogrolls/index.js'
import type {
  DiscoverOnErrorFn,
  DiscoverOnProgressFn,
  DiscoverOptions,
  DiscoverResult,
} from '../common/types.js'
import { discoverFavicons } from '../favicons/index.js'
import { discoverFeeds } from '../feeds/index.js'
import { discoverHubs } from '../hubs/discover/index.js'
import type { HubResult } from '../hubs/discover/types.js'
import locales from '../locales.json' with { type: 'json' }

type Callbacks = Pick<DiscoverOptions<unknown>, 'onProgress' | 'onError'>

type Results = Array<DiscoverResult | HubResult>

type StartFn = (callbacks: Callbacks) => Promise<Results>

type ParsedArguments = {
  command: Command
  isJson: boolean
  start: StartFn
}

export const options = {
  methods: { type: 'string' },
  concurrency: { type: 'string' },
  'stop-on-first': { type: 'boolean' },
  'stop-on-first-method': { type: 'boolean' },
  'include-invalid': { type: 'boolean' },
  json: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
} as const satisfies ParseArgsConfig['options']

export const help = `Usage: feedscout <command> <url> [options]

Commands:
  feeds       Discover feeds
  blogrolls   Discover blogrolls
  favicons    Discover favicons
  hubs        Discover hubs

Options:
  --methods <list>       Comma-separated methods
  --concurrency <n>      Max parallel validations
  --stop-on-first        Stop after first valid result
  --stop-on-first-method Stop after first method with results
  --include-invalid      Include invalid results, on stderr without --json
  --json                 Print the full results as JSON
  -h, --help             Show help`

// The methods each discover function runs by default, in its own order.
const commandMethods = {
  feeds: ['platform', 'html', 'headers', 'guess'],
  blogrolls: ['html', 'headers', 'guess'],
  favicons: ['platform', 'feed', 'html', 'headers', 'guess'],
  hubs: ['headers', 'feed', 'html'],
} as const

type Command = keyof typeof commandMethods

const hubsIgnoredFlags: Array<keyof typeof options> = [
  'concurrency',
  'stop-on-first',
  'stop-on-first-method',
  'include-invalid',
]

const isCommand = (value: string): value is Command => {
  return Object.hasOwn(commandMethods, value)
}

const parseMethods = <TMethod extends string>(
  value: string | undefined,
  allowed: ReadonlyArray<TMethod>,
): Array<TMethod> | undefined => {
  if (value === undefined) {
    return
  }

  const methods = value.split(',')

  for (const method of methods) {
    if (!allowed.includes(method as TMethod)) {
      throw new Error(t(locales.errors.unknownMethod, { method, allowed: allowed.join(', ') }))
    }
  }

  return methods as Array<TMethod>
}

const parseConcurrency = (value: string | undefined): number | undefined => {
  if (value === undefined) {
    return
  }

  const concurrency = Number(value)

  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(locales.errors.invalidConcurrency)
  }

  return concurrency
}

const writeProgress: DiscoverOnProgressFn = (progress) => {
  process.stderr.write(
    `\r\x1b[K[${progress.tested}/${progress.total}] ${progress.found} found — ${progress.current}`,
  )
}

const clearProgress = () => {
  if (process.stderr.isTTY) {
    process.stderr.write('\r\x1b[K')
  }
}

const replacer = (_key: string, value: unknown) => {
  if (value instanceof Error) {
    return value.message
  }

  return value
}

// Throws on wrong arguments, before anything is fetched. Undefined when help was asked for.
const parseArguments = (args: Array<string>): ParsedArguments | undefined => {
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true })

  if (values.help) {
    return
  }

  const [command, url, ...extra] = positionals

  if (!command) {
    throw new Error(locales.errors.commandRequired)
  }

  if (!isCommand(command)) {
    throw new Error(t(locales.errors.unknownCommand, { command }))
  }

  if (!url) {
    throw new Error(locales.errors.urlRequired)
  }

  if (extra.length > 0) {
    throw new Error(t(locales.errors.unexpectedArgument, { argument: extra[0] }))
  }

  if (command === 'hubs') {
    for (const flag of hubsIgnoredFlags) {
      if (values[flag] !== undefined) {
        console.error(`Ignoring --${flag}: not supported by hubs`)
        delete values[flag]
      }
    }
  }

  const sharedOptions = {
    concurrency: parseConcurrency(values.concurrency),
    stopOnFirstResult: values['stop-on-first'],
    stopOnFirstMethod: values['stop-on-first-method'],
    includeInvalid: values['include-invalid'],
  }

  const createStart = (): StartFn => {
    switch (command) {
      case 'feeds': {
        const methods = parseMethods(values.methods, commandMethods.feeds)

        return (callbacks) => discoverFeeds(url, { ...sharedOptions, ...callbacks, methods })
      }

      case 'blogrolls': {
        const methods = parseMethods(values.methods, commandMethods.blogrolls)

        return (callbacks) => discoverBlogrolls(url, { ...sharedOptions, ...callbacks, methods })
      }

      case 'favicons': {
        const methods = parseMethods(values.methods, commandMethods.favicons)

        return (callbacks) => discoverFavicons(url, { ...sharedOptions, ...callbacks, methods })
      }

      case 'hubs': {
        const methods = parseMethods(values.methods, commandMethods.hubs)

        return ({ onError }) => discoverHubs(url, { methods, onError })
      }
    }
  }

  return { command, isJson: values.json ?? false, start: createStart() }
}

const getAddresses = (results: Results): Array<string> => {
  const addresses: Array<string> = []

  for (const result of results) {
    if ('hub' in result) {
      addresses.push(result.hub)
    } else if (result.isValid) {
      addresses.push(result.url)
    }
  }

  // One hub can be announced for two topics, which only the JSON output tells apart.
  return [...new Set(addresses)]
}

const printAddresses = (command: Command, results: Results, addresses: Array<string>) => {
  for (const result of results) {
    if ('isValid' in result && !result.isValid) {
      console.error(`Invalid: ${result.url}`)
    }
  }

  if (addresses.length === 0) {
    console.error(`No ${command} found`)
    return
  }

  console.log(addresses.join('\n'))
}

const discover = async ({ command, isJson, start }: ParsedArguments) => {
  let isInputUnreachable = false

  // Only a failed input fetch fails the run. The other phases cover one candidate or handler, and
  // the remaining methods can still find results.
  const onError: DiscoverOnErrorFn = (error, context) => {
    const message = error instanceof Error ? error.message : String(error)
    const url = context.url ? ` (${context.url})` : ''

    clearProgress()
    console.error(`${context.phase}: ${message}${url}`)

    if (context.phase === 'fetchInput') {
      isInputUnreachable = true
    }
  }

  const results = await start({
    onProgress: process.stderr.isTTY ? writeProgress : undefined,
    onError,
  })
  const addresses = getAddresses(results)

  clearProgress()

  if (isJson) {
    console.log(JSON.stringify(results, replacer, 2))
  } else {
    printAddresses(command, results, addresses)
  }

  if (isInputUnreachable || addresses.length === 0) {
    process.exitCode = 1
  }
}

const readArguments = (args: Array<string>): ParsedArguments | undefined => {
  try {
    const parsed = parseArguments(args)

    if (!parsed) {
      console.log(help)
    }

    return parsed
  } catch (error) {
    console.error(`${error instanceof Error ? error.message : error}\n\n${help}`)
    process.exitCode = 2
  }
}

export const run = async (args = process.argv.slice(2)): Promise<void> => {
  const parsed = readArguments(args)

  if (!parsed) {
    return
  }

  try {
    await discover(parsed)
  } catch (error) {
    clearProgress()
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}

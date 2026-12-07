import { isNonEmptyString, isPlainObject, isString, t } from 'trousse'
import type { FetchFnResponse } from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils.js'
import locales from '../locales.json' with { type: 'json' }

// The status and URL ride in the cause, so an onError consumer can tell a 404 from a 500 without
// parsing the message.
export const createStatusError = (response: FetchFnResponse): Error => {
  return new Error(
    t(locales.errors.unexpectedStatus, { status: response.status, url: response.url }),
    {
      cause: {
        status: response.status,
        url: response.url,
      },
    },
  )
}

// A non-2xx response carries an error page, not the data an enricher asked for.
export const getResponseText = (response: FetchFnResponse): string => {
  if (!isSuccessfulStatus(response.status)) {
    throw createStatusError(response)
  }

  if (!isString(response.body)) {
    throw new Error(t(locales.errors.unexpectedStreamBody, { url: response.url }))
  }

  return response.body
}

// biome-ignore lint/suspicious/noExplicitAny: Matches JSON.parse return type.
export const parseResponseJson = (response: FetchFnResponse): any => {
  return JSON.parse(getResponseText(response))
}

const escapedSlashRegex = /~1/g
const escapedTildeRegex = /~0/g

// An RFC 6901 pointer names a JSON value by its path, with `~1` for `/` and `~0` for `~` in a
// segment, so `/images/avatar/src` reads `json.images.avatar.src`.
export const getPointerValue = (json: unknown, pointer: string): unknown => {
  if (!pointer) {
    return json
  }

  let value = json

  for (const segment of pointer.slice(1).split('/')) {
    if (!isPlainObject(value) && !Array.isArray(value)) {
      return
    }

    const name = segment.replace(escapedSlashRegex, '/').replace(escapedTildeRegex, '~')

    value = (value as Record<string, unknown>)[name]
  }

  return value
}

// A urlatlas `api` row lists its pointers in order, and the first that names a non-empty string
// holds the image.
export const getPointedUrl = (json: unknown, pointers: Array<string> = []): string | undefined => {
  for (const pointer of pointers) {
    const value = getPointerValue(json, pointer)

    if (isNonEmptyString(value)) {
      return value
    }
  }
}

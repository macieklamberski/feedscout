import { callQuietly, isString, isThenable } from 'trousse'
import type { DiscoverErrorContext, DiscoverOnErrorFn } from '../types.js'

// onError is where failures get reported, so a throw or a rejection from it has nowhere to go
// and a broken callback cannot end discovery.
export const reportError = (
  onError: DiscoverOnErrorFn | undefined,
  error: unknown,
  context: DiscoverErrorContext,
): void => {
  callQuietly(onError, error, context)
}

// Runs a user-supplied function. A throw never ends discovery: it is reported through onError
// and the fallback is used. The fallback also stands in when the function returns nothing, and
// it is the URL named in the report unless another one is given.
export const attempt = <TValue, TFallback>(
  callback: () => TValue,
  fallback: TFallback,
  phase: DiscoverErrorContext['phase'],
  onError: DiscoverOnErrorFn | undefined,
  url?: string,
): NonNullable<TValue> | TFallback => {
  const context: DiscoverErrorContext = {
    phase,
    url: url ?? (isString(fallback) ? fallback : undefined),
  }

  try {
    const result = callback()

    // A function typed as sync can still be async. A promise is no value to a sync caller, so
    // the fallback is used, and a rejection is reported the same way as a throw.
    if (isThenable(result)) {
      void Promise.resolve(result).catch((error) => reportError(onError, error, context))

      return fallback
    }

    return result ?? fallback
  } catch (error) {
    reportError(onError, error, context)

    return fallback
  }
}

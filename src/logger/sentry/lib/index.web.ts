import {type ComponentType} from 'react'

type StubEvent = {
  tags?: Record<string, unknown>
  extra?: Record<string, unknown>
  [key: string]: unknown
}

const noop = (..._args: unknown[]) => {}
const noopSpan = {end: noop, setAttribute: noop, setStatus: noop}
const noopScope = {
  addAttachment: noop,
  addEventProcessor: (_cb: (event: StubEvent) => unknown) => noopScope,
  captureMessage: (_message: string, _captureContext?: unknown) => '',
  setTag: noop,
  setTags: noop,
  setExtra: noop,
  setExtras: noop,
  setContext: noop,
  setLevel: noop,
  setFingerprint: noop,
  setUser: noop,
}

/**
 * No-op Sentry stub for the For You custom client so @sentry/browser is
 * completely tree-shaken out of the web bundle.
 */
export const Sentry = {
  addBreadcrumb: noop,
  captureException: (_exception: unknown, _captureContext?: unknown) => '',
  captureFeedback: (_feedback: unknown, _hint?: unknown) => '',
  captureMessage: (_message: string, _captureContext?: unknown) => '',
  featureFlagsIntegration: () => ({
    name: 'FeatureFlags',
    addFeatureFlag: noop,
  }),
  getClient: ():
    | {getOptions: () => {dsn?: string; enabled?: boolean}}
    | undefined => undefined,
  setUser: noop,
  startInactiveSpan: (_options?: unknown) => noopSpan,
  withActiveSpan: <T>(_span: unknown, cb: () => T): T => cb(),
  withScope: <T>(cb: (scope: typeof noopScope) => T): T => cb(noopScope),
  wrap: <P extends Record<string, unknown>>(
    component: ComponentType<P>,
  ): ComponentType<P> => component,
}

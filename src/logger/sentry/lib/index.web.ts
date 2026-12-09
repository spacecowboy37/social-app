import {type ComponentType} from 'react'

const noop = () => {}
const noopSpan = {end: noop, setAttribute: noop, setStatus: noop}
const noopScope = {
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
  captureException: () => '',
  captureFeedback: () => '',
  captureMessage: () => '',
  featureFlagsIntegration: () => ({
    name: 'FeatureFlags',
    addFeatureFlag: noop,
  }),
  getClient: () => undefined,
  setUser: noop,
  startInactiveSpan: () => noopSpan,
  withActiveSpan: <T>(_span: unknown, cb: () => T): T => cb(),
  withScope: <T>(cb: (scope: typeof noopScope) => T): T => cb(noopScope),
  wrap: <P extends Record<string, unknown>>(
    component: ComponentType<P>,
  ): ComponentType<P> => component,
}

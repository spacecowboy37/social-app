import {
  type Attributes,
  type FeatureApiResponse,
  type FeatureDefinition,
  type FeatureResult,
  type GrowthBook,
  type Options,
  type RefreshFeaturesOptions,
} from '@growthbook/growthbook'

/**
 * Lightweight no-op GrowthBook client for the For You custom client so the
 * @growthbook/growthbook runtime SDK is completely tree-shaken out of the
 * web bundle and no requests are sent to Bluesky's GrowthBook host.
 */
class NoopGrowthBook {
  private attributes: Attributes = {}
  private features: Record<string, FeatureDefinition> = {}

  init(_opts?: unknown) {
    return Promise.resolve({success: true as const, source: 'cache' as const})
  }
  initSync(_opts?: unknown) {
    return {success: true as const, source: 'cache' as const}
  }
  refreshFeatures(_opts?: RefreshFeaturesOptions) {
    return Promise.resolve()
  }
  getFeatures() {
    return this.features
  }
  setFeatures(next: Record<string, FeatureDefinition>) {
    this.features = next || {}
  }
  getPayload(): FeatureApiResponse {
    return {features: this.features}
  }
  getDecryptedPayload(): FeatureApiResponse {
    return {features: this.features}
  }
  setPayload(payload: FeatureApiResponse) {
    this.features = payload?.features || {}
    return Promise.resolve()
  }
  evalFeature<T = unknown>(_key: string): FeatureResult<T> {
    return {
      value: null,
      on: false,
      off: true,
      source: 'unknownFeature',
      ruleId: '',
    }
  }
  isOn(_key: string): boolean {
    return false
  }
  getFeatureValue<T>(_key: string, fallback: T): T {
    return fallback
  }
  setAttributes(attrs: Attributes) {
    this.attributes = attrs
    return Promise.resolve()
  }
  getAttributes(): Attributes {
    return this.attributes
  }
  setTrackingCallback(_cb: unknown) {}
  setFeatureUsageCallback(_cb: unknown) {}
  setDeferredTrackingCalls(_calls: unknown[]) {}
  setRenderer(_fn: unknown) {}
  getAllResults() {
    return new Map()
  }
  subscribe(_cb: unknown) {
    return () => {}
  }
}

export function createGrowthBook(
  _options: Options,
  _fallback?: FeatureApiResponse,
): GrowthBook {
  return new NoopGrowthBook() as unknown as GrowthBook
}

export function refreshGrowthBook(
  _client: GrowthBook,
  _options?: RefreshFeaturesOptions,
): Promise<void> {
  return Promise.resolve()
}

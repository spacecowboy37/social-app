import {type ReplySortResultItem} from './api'

export const STORAGE_REPLY_SORT_ENABLED = 'foryou_reply_sort_enabled'
export const STORAGE_REPLY_SORT_PRESET = 'foryou_reply_sort_preset'
export const STORAGE_REPLY_SORT_WEIGHTS = 'foryou_reply_sort_weights'
export const STORAGE_REPLY_SORT_SHOW_DOT = 'foryou_reply_sort_show_dot'

export type ReplySortWeights = Record<string, number>

export type ReplySortFeatureDef = {
  key: string
  label: string
  min: number
  max: number
  step: number
}

export const REPLY_SORT_FEATURES: ReplySortFeatureDef[] = [
  {key: 'als_cos', label: 'Cosine (als_cos)', min: 0, max: 5, step: 0.1},
  {
    key: 'thread_cent_cos',
    label: 'Thread-cent cos',
    min: 0,
    max: 5,
    step: 0.1,
  },
  {key: 'author_cos', label: 'Author cos', min: 0, max: 5, step: 0.1},
  {
    key: 'pers_likes_cent_p2',
    label: 'Pers. likes (cent²)',
    min: 0,
    max: 3,
    step: 0.05,
  },
  {key: 'log1p_likes', label: 'log(1 + likes)', min: 0, max: 4, step: 0.1},
  {key: 'is_zero_likes', label: '0-like boost', min: 0, max: 3, step: 0.1},
  {key: 'rel_recency', label: 'Recency', min: 0, max: 5, step: 0.1},
  {key: 'als_dot', label: 'ALS dot', min: -3, max: 3, step: 0.1},
]

export type ReplySortPresetId =
  | 'listnet'
  | 'cosine'
  | 'thread_cent'
  | 'cos_logl'
  | 'pers_likes'
  | 'author_cos'
  | 'custom'

export const REPLY_SORT_PRESETS: Record<
  Exclude<ReplySortPresetId, 'custom'>,
  {label: string; weights: ReplySortWeights}
> = {
  listnet: {
    label: 'ListNet',
    weights: {
      als_dot: -1.2238,
      als_cos: 1.4045,
      thread_cent_cos: 0.1224,
      author_cos: 0.1736,
      author_has_vec: -0.2298,
      pers_likes_p1: -0.0006,
      pers_likes_cent_p2: 0.0129,
      log1p_likes: 1.3275,
      is_zero_likes: 0.6999,
      rel_recency: 3.0894,
    },
  },
  cosine: {
    label: 'Cosine only',
    weights: {als_cos: 1.0},
  },
  thread_cent: {
    label: 'Thread-cent cos',
    weights: {thread_cent_cos: 1.0},
  },
  cos_logl: {
    label: 'Cos + 0.5·logL',
    weights: {als_cos: 1.4, log1p_likes: 0.5},
  },
  pers_likes: {
    label: 'Pers. likes',
    weights: {pers_likes_cent_p2: 1.0},
  },
  author_cos: {
    label: 'Author cos',
    weights: {author_cos: 1.0},
  },
}

export function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(key)
      if (v === 'false') return false
      if (v === 'true') return true
    }
  } catch {
    // ignore storage errors
  }
  return fallback
}

export function writeStoredString(key: string, val: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, val)
    }
  } catch {
    // ignore storage errors
  }
}

export function readStoredPreset(): ReplySortPresetId {
  try {
    if (typeof localStorage !== 'undefined') {
      const p = localStorage.getItem(STORAGE_REPLY_SORT_PRESET)
      if (p === 'custom' || (p && p in REPLY_SORT_PRESETS)) {
        return p as ReplySortPresetId
      }
    }
  } catch {
    // ignore
  }
  return 'listnet'
}

export function readStoredWeights(preset: ReplySortPresetId): ReplySortWeights {
  if (preset !== 'custom') {
    return {...REPLY_SORT_PRESETS[preset].weights}
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_REPLY_SORT_WEIGHTS)
      if (raw) {
        const parsed = JSON.parse(raw) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as ReplySortWeights
        }
      }
    }
  } catch {
    // ignore
  }
  return {...REPLY_SORT_PRESETS.listnet.weights}
}

export function computeCustomScore(
  meta: ReplySortResultItem | undefined,
  weights: ReplySortWeights,
): number | null {
  if (!meta) return null
  if (meta.scored === false) return null
  const f = meta.features
  if (!f) {
    return typeof meta.score === 'number' ? meta.score : null
  }
  let s = 0
  for (const k of Object.keys(weights)) {
    const w = weights[k]
    if (!w) continue
    const v = f[k]
    if (typeof v === 'number' && Number.isFinite(v)) {
      s += w * v
    }
  }
  return s
}

export function getDisplayCosine(
  meta: ReplySortResultItem | undefined,
): number | null {
  if (!meta || meta.scored === false) return null
  const f = meta.features
  if (!f) return null
  if (typeof f.als_cos === 'number' && Number.isFinite(f.als_cos)) {
    return f.als_cos
  }
  if (typeof f.author_cos === 'number' && Number.isFinite(f.author_cos)) {
    return f.author_cos
  }
  if (
    typeof f.thread_cent_cos === 'number' &&
    Number.isFinite(f.thread_cent_cos)
  ) {
    return f.thread_cent_cos
  }
  return null
}

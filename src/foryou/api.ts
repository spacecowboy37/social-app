import {type Client} from '@atproto/lex'

export const FORYOU_ORIGIN = 'https://foryou.club'
export const FORYOU_PROXY_SERVICE = 'did:web:foryou.club#fy_club'
export const FORYOU_CLIENT_ID =
  process.env.EXPO_PUBLIC_FORYOU_CLIENT_ID ||
  (typeof window !== 'undefined' && window.location?.hostname) ||
  'social-app'

export class ForYouApiError extends Error {
  status: number
  code: string
  subscribeUrl?: string

  constructor(
    status: number,
    code: string,
    message: string,
    subscribeUrl?: string,
  ) {
    super(message)
    this.name = 'ForYouApiError'
    this.status = status
    this.code = code
    this.subscribeUrl = subscribeUrl
  }
}

async function parseErrorResponse(res: Response): Promise<ForYouApiError> {
  let body: {
    error?: string
    message?: string
    subscribe_url?: string
  } | null = null
  try {
    body = await res.json()
  } catch {
    // ignore non-JSON body
  }
  const code = body?.error || `HTTP_${res.status}`
  const message =
    body?.message ||
    (res.status === 503
      ? 'The For You server is busy right now. Please try again in a moment.'
      : `For You request failed (${res.status}).`)
  return new ForYouApiError(res.status, code, message, body?.subscribe_url)
}

/**
 * Make an authenticated GET call to foryou.club/xrpc/<nsid> proxied through
 * the signed-in user's PDS (atproto-proxy: did:web:foryou.club#fy_club).
 */
export async function fyProxyGet<T>(
  pdsClient: Client,
  nsid: string,
  params?: Record<string, string | undefined>,
): Promise<T> {
  const qs = new URLSearchParams()
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        qs.set(k, v)
      }
    }
  }
  const query = qs.toString()
  const path: `/${string}` = `/xrpc/${nsid}${query ? `?${query}` : ''}`
  const res = await pdsClient.agent.fetchHandler(path, {
    method: 'GET',
    headers: {
      accept: 'application/json',
      'atproto-proxy': FORYOU_PROXY_SERVICE,
      'x-foryou-client': FORYOU_CLIENT_ID,
    },
  })
  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  return (await res.json()) as T
}

/**
 * Make an authenticated POST call to foryou.club/xrpc/<nsid> proxied through
 * the signed-in user's PDS (atproto-proxy: did:web:foryou.club#fy_club).
 */
export async function fyProxyPost<T>(
  pdsClient: Client,
  nsid: string,
  body: unknown,
): Promise<T> {
  const res = await pdsClient.agent.fetchHandler(`/xrpc/${nsid}`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'atproto-proxy': FORYOU_PROXY_SERVICE,
      'x-foryou-client': FORYOU_CLIENT_ID,
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  return (await res.json()) as T
}

export type TranslatePostResponse = {
  translatedText: string
  sourceLang?: string
  targetLang?: string
}

export async function fyTranslatePost(
  pdsClient: Client,
  params: {
    uri?: string
    text: string
    targetLang: string
    contextText?: string
  },
): Promise<TranslatePostResponse> {
  return fyProxyPost<TranslatePostResponse>(
    pdsClient,
    'club.foryou.translatePost',
    params,
  )
}

export type GenerateAltTextResponse = {
  altText: string
}

export async function fyGenerateAltText(
  pdsClient: Client,
  params: {
    image: string
    lang?: string
  },
): Promise<GenerateAltTextResponse> {
  return fyProxyPost<GenerateAltTextResponse>(
    pdsClient,
    'club.foryou.generateAltText',
    params,
  )
}

export type AlsoLikedResponse = {
  post?: string
  num_input_ratings?: number
  cursor?: string
  feed?: Array<{post: string}>
}

export type PostContextItem = {
  post: string
  score?: number
  num_coraters?: number
}

export type PostContextQuotedItem = {
  post: string
  score?: number
  total_corater_likes?: number
  num_quote_posts?: number
}

export type PostContextFreeQuota = {
  used: number
  limit: number
  remaining: number
  subscribe_url?: string
}

export type PostContextResponse = {
  post?: string
  num_input_ratings?: number
  feed?: PostContextItem[]
  quoted_feed?: PostContextQuotedItem[]
  free_quota?: PostContextFreeQuota
}

export async function fyPostContext(
  pdsClient: Client,
  postUrl: string,
  limit = 20,
): Promise<PostContextResponse> {
  return fyProxyGet<PostContextResponse>(
    pdsClient,
    'club.foryou.getPostContext',
    {
      post: postUrl,
      limit: String(limit),
    },
  )
}

export async function fyAlsoLiked(
  postUrl: string,
  cursor?: string,
): Promise<AlsoLikedResponse> {
  const qs = new URLSearchParams({
    format: 'json',
    post: postUrl,
  })
  if (cursor) {
    qs.set('cursor', cursor)
  }
  const res = await fetch(`${FORYOU_ORIGIN}/also-liked?${qs.toString()}`, {
    headers: {accept: 'application/json'},
  })
  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  return (await res.json()) as AlsoLikedResponse
}

export type ExplainSourceItem = {
  item: string
  num_coraters?: number
}

export type ExplainCorater = {
  user: string
  num_common_likes?: number
  score?: number
}

export type ExplainResponse = {
  item?: string
  source_items?: ExplainSourceItem[]
  source_coraters?: ExplainCorater[]
}

export async function fyExplainPost(
  pdsClient: Client,
  postUrl: string,
): Promise<ExplainResponse> {
  return fyProxyGet<ExplainResponse>(pdsClient, 'club.foryou.feed.explain', {
    post: postUrl,
  })
}

export async function fyMuteAuthor(
  pdsClient: Client,
  author: string,
  muted: boolean,
): Promise<{status?: string}> {
  return fyProxyPost<{status?: string}>(pdsClient, 'club.foryou.muteAuthor', {
    author,
    muted,
  })
}

export async function fyIgnoreLike(
  pdsClient: Client,
  post: string,
): Promise<{status?: string}> {
  return fyProxyPost<{status?: string}>(pdsClient, 'club.foryou.ignoreLike', {
    post,
  })
}

export type ReplySortReplyInput = {
  uri: string
  author_did: string
  like_count?: number
  created_at?: number
}

export type ReplySortResultItem = {
  uri: string
  score: number
  scored?: boolean
  features?: Record<string, number>
}

export type ReplySortResponse = {
  model_ready?: boolean
  viewer_in_model?: boolean
  results?: ReplySortResultItem[]
}

export async function fySortReplies(
  pdsClient: Client,
  params: {
    root_uri?: string
    root_author_did?: string
    mode?: string
    replies: ReplySortReplyInput[]
  },
): Promise<ReplySortResponse> {
  return fyProxyPost<ReplySortResponse>(
    pdsClient,
    'club.foryou.sortReplies',
    params,
  )
}

export function atUriToCanonicalBskyUrl(uri: string, handle?: string): string {
  const m = /^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/([^/]+)$/.exec(uri || '')
  if (!m) return 'https://bsky.app'
  const actor = handle && handle !== 'handle.invalid' ? handle : m[1]
  return `https://bsky.app/profile/${encodeURIComponent(actor)}/post/${encodeURIComponent(m[2])}`
}

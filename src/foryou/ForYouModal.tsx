import {useCallback, useEffect, useRef, useState} from 'react'
import {Pressable, ScrollView, View} from 'react-native'
import {Image} from 'expo-image'

import {usePdsClient, useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {
  atUriToCanonicalBskyUrl,
  type ExplainCorater,
  type ExplainSourceItem,
  ForYouApiError,
  fyAlsoLiked,
  fyExplainPost,
} from './api'
import {useForYouModal} from './ForYouModalContext'

const BSKY_PUBLIC_API = 'https://public.api.bsky.app/xrpc'

type HydratedPost = {
  uri: string
  author?: {
    did?: string
    handle?: string
    displayName?: string
    avatar?: string
  }
  record?: {
    text?: string
    createdAt?: string
  }
  embed?: {
    $type?: string
    images?: Array<{thumb?: string; alt?: string}>
    media?: {
      $type?: string
      images?: Array<{thumb?: string; alt?: string}>
    }
  }
  replyCount?: number
  repostCount?: number
  likeCount?: number
  indexedAt?: string
}

type HydratedProfile = {
  did: string
  handle?: string
  displayName?: string
  avatar?: string
}

function atUriToAppPath(uri: string, handle?: string): string {
  const m = /^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/([^/]+)$/.exec(uri || '')
  if (!m) return '/'
  const actor = handle && handle !== 'handle.invalid' ? handle : m[1]
  return `/profile/${encodeURIComponent(actor)}/post/${encodeURIComponent(m[2])}`
}

function atUriToDid(uri: string): string {
  if (!uri || !uri.startsWith('at://')) return uri || ''
  return uri.slice(5).split('/')[0]
}

function fmtNum(n?: number): string {
  const v = n || 0
  if (v >= 10000) return `${Math.round(v / 1000)}k`
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(v)
}

function extractThumbs(embed?: HydratedPost['embed']): string[] {
  if (!embed) return []
  const imgs =
    embed.$type === 'app.bsky.embed.images#view'
      ? embed.images
      : embed.$type === 'app.bsky.embed.recordWithMedia#view' &&
          embed.media?.$type === 'app.bsky.embed.images#view'
        ? embed.media.images
        : undefined
  return (imgs || [])
    .map(im => im.thumb || '')
    .filter(u => /^https?:\/\//i.test(u))
    .slice(0, 4)
}

async function hydratePosts(
  uris: string[],
  cache: Map<string, HydratedPost>,
): Promise<void> {
  const missing = Array.from(new Set(uris.filter(Boolean))).filter(
    u => !cache.has(u),
  )
  for (let i = 0; i < missing.length; i += 25) {
    const batch = missing.slice(i, i + 25)
    const qs = batch.map(u => `uris=${encodeURIComponent(u)}`).join('&')
    try {
      const resp = await fetch(
        `${BSKY_PUBLIC_API}/app.bsky.feed.getPosts?${qs}`,
      )
      if (resp.ok) {
        const data = (await resp.json()) as {posts?: HydratedPost[]}
        for (const p of data.posts || []) {
          if (p?.uri) cache.set(p.uri, p)
        }
      }
    } catch {
      // ignore hydration errors for individual batches
    }
  }
}

async function hydrateProfiles(
  dids: string[],
  cache: Map<string, HydratedProfile>,
): Promise<void> {
  const missing = Array.from(new Set(dids.filter(Boolean))).filter(
    d => !cache.has(d),
  )
  for (let i = 0; i < missing.length; i += 25) {
    const batch = missing.slice(i, i + 25)
    const qs = batch.map(d => `actors=${encodeURIComponent(d)}`).join('&')
    try {
      const resp = await fetch(
        `${BSKY_PUBLIC_API}/app.bsky.actor.getProfiles?${qs}`,
      )
      if (resp.ok) {
        const data = (await resp.json()) as {profiles?: HydratedProfile[]}
        for (const p of data.profiles || []) {
          if (p?.did) cache.set(p.did, p)
        }
      }
    } catch {
      // ignore
    }
  }
}

function ModalPostCard({
  post,
  meta,
  seed,
  hideChain,
  onChain,
  onNavigate,
}: {
  post: HydratedPost
  meta?: string
  seed?: boolean
  hideChain?: boolean
  onChain: (postUrl: string) => void
  onNavigate: () => void
}) {
  const t = useTheme()
  const author = post.author || {}
  const handle =
    author.handle && author.handle !== 'handle.invalid' ? author.handle : ''
  const name = author.displayName || handle || author.did || 'Unknown'
  const canonicalUrl = atUriToCanonicalBskyUrl(post.uri, handle)
  const postPath = atUriToAppPath(post.uri, handle)
  const profilePath = `/profile/${encodeURIComponent(handle || author.did || '')}`
  const thumbs = extractThumbs(post.embed)

  return (
    <View
      style={[
        a.p_md,
        a.rounded_md,
        a.border,
        a.mb_sm,
        seed ? t.atoms.bg_contrast_50 : t.atoms.bg,
        t.atoms.border_contrast_low,
      ]}>
      {meta ? (
        <Text
          style={[
            a.text_xs,
            a.font_semi_bold,
            t.atoms.text_contrast_medium,
            a.mb_xs,
          ]}>
          {meta}
        </Text>
      ) : null}

      <View style={[a.flex_row, a.align_center, a.gap_sm, a.mb_xs]}>
        {author.avatar ? (
          <Image
            source={{uri: author.avatar}}
            style={{width: 28, height: 28, borderRadius: 14}}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <Link
          to={profilePath}
          label={name}
          onPress={onNavigate}
          style={[a.flex_row, a.align_center, a.gap_xs, a.flex_shrink]}>
          <Text
            style={[a.text_sm, a.font_bold, t.atoms.text]}
            numberOfLines={1}>
            {name}
          </Text>
          {handle ? (
            <Text
              style={[a.text_xs, t.atoms.text_contrast_medium]}
              numberOfLines={1}>
              @{handle}
            </Text>
          ) : null}
        </Link>
      </View>

      <Link to={postPath} label="Open post" onPress={onNavigate}>
        {post.record?.text ? (
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text, a.mb_xs]}>
            {post.record.text}
          </Text>
        ) : null}
      </Link>

      {thumbs.length > 0 ? (
        <View style={[a.flex_row, a.flex_wrap, a.gap_xs, a.mb_xs]}>
          {thumbs.map(src => (
            <Image
              key={src}
              source={{uri: src}}
              style={{
                width: thumbs.length === 1 ? 220 : 120,
                height: thumbs.length === 1 ? 140 : 90,
                borderRadius: 6,
              }}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
          ))}
        </View>
      ) : null}

      <View style={[a.flex_row, a.align_center, a.justify_between, a.mt_xs]}>
        <Link
          to={postPath}
          label="Open post"
          onPress={onNavigate}
          style={[a.flex_row, a.align_center, a.gap_md]}>
          <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
            💬 {fmtNum(post.replyCount)}
          </Text>
          <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
            🔁 {fmtNum(post.repostCount)}
          </Text>
          <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
            ♥ {fmtNum(post.likeCount)}
          </Text>
        </Link>

        {!hideChain ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChain(canonicalUrl)}
            style={[a.px_sm, a.py_2xs, a.rounded_full, t.atoms.bg_contrast_50]}>
            <Text
              style={[
                a.text_xs,
                a.font_semi_bold,
                {color: t.palette.primary_500},
              ]}>
              Also liked →
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

export function ForYouModal() {
  const t = useTheme()
  const control = Dialog.useDialogControl()
  const {state, close, setTab, pushPost, goBack} = useForYouModal()
  const {hasSession} = useSession()
  const pdsClient = usePdsClient()

  const postCacheRef = useRef<Map<string, HydratedPost>>(new Map())
  const profileCacheRef = useRef<Map<string, HydratedProfile>>(new Map())
  const reqSeqRef = useRef(0)

  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [seedUri, setSeedUri] = useState('')
  const [alsoLikedUris, setAlsoLikedUris] = useState<string[]>([])
  const [alsoLikedCursor, setAlsoLikedCursor] = useState('')
  const [alsoLikedEmptyMsg, setAlsoLikedEmptyMsg] = useState('')
  const [explainSources, setExplainSources] = useState<ExplainSourceItem[]>([])
  const [explainCoraters, setExplainCoraters] = useState<ExplainCorater[]>([])
  const [, setHydrationTick] = useState(0)

  useEffect(() => {
    if (state.open) {
      control.open()
    } else {
      control.close()
    }
  }, [state.open, control])

  const loadAlsoLiked = useCallback(
    async (postUrl: string, appendCursor?: string) => {
      const seq = ++reqSeqRef.current
      if (appendCursor) {
        setLoadingMore(true)
      } else {
        setLoading(true)
        setError('')
        setAlsoLikedUris([])
        setAlsoLikedCursor('')
        setAlsoLikedEmptyMsg('')
        setSeedUri('')
      }
      try {
        const data = await fyAlsoLiked(postUrl, appendCursor)
        if (seq !== reqSeqRef.current) return
        const newUris = (data.feed || []).map(r => r.post).filter(Boolean)
        const nextSeed = data.post || ''
        await hydratePosts(
          nextSeed ? [nextSeed, ...newUris] : newUris,
          postCacheRef.current,
        )
        if (seq !== reqSeqRef.current) return
        setSeedUri(nextSeed)
        setAlsoLikedUris(prev =>
          appendCursor ? [...prev, ...newUris] : newUris,
        )
        setAlsoLikedCursor(data.cursor || '')
        if (data.num_input_ratings === 0) {
          setAlsoLikedEmptyMsg(
            'This post is not in the For You database yet (or is older than 90 days).',
          )
        } else if (
          !newUris.some(u => postCacheRef.current.has(u)) &&
          !data.cursor &&
          !appendCursor
        ) {
          setAlsoLikedEmptyMsg('No co-liked posts found for this post yet.')
        }
        setHydrationTick(x => x + 1)
      } catch (err) {
        if (seq !== reqSeqRef.current) return
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load recommendations.',
        )
      } finally {
        if (seq === reqSeqRef.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [],
  )

  const loadExplain = useCallback(
    async (postUrl: string) => {
      const seq = ++reqSeqRef.current
      setLoading(true)
      setError('')
      setSeedUri('')
      setExplainSources([])
      setExplainCoraters([])

      if (!hasSession) {
        setLoading(false)
        setError('Sign in to see why For You recommended this post.')
        return
      }

      try {
        const data = await fyExplainPost(pdsClient, postUrl)
        if (seq !== reqSeqRef.current) return
        const nextSeed = data.item || ''
        const sources = data.source_items || []
        const coraters = data.source_coraters || []
        await Promise.all([
          hydratePosts(
            [nextSeed, ...sources.map(s => s.item)].filter(Boolean),
            postCacheRef.current,
          ),
          hydrateProfiles(
            coraters.map(c => atUriToDid(c.user)).filter(Boolean),
            profileCacheRef.current,
          ),
        ])
        if (seq !== reqSeqRef.current) return
        setSeedUri(nextSeed)
        setExplainSources(sources)
        setExplainCoraters(coraters)
        setHydrationTick(x => x + 1)
      } catch (err) {
        if (seq !== reqSeqRef.current) return
        setError(
          err instanceof ForYouApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not explain this post.',
        )
      } finally {
        if (seq === reqSeqRef.current) {
          setLoading(false)
        }
      }
    },
    [hasSession, pdsClient],
  )

  useEffect(() => {
    if (!state.open || !state.postUrl) return
    if (state.tab === 'also-liked') {
      void loadAlsoLiked(state.postUrl)
    } else {
      void loadExplain(state.postUrl)
    }
  }, [state.open, state.postUrl, state.tab, loadAlsoLiked, loadExplain])

  const seedPost = seedUri ? postCacheRef.current.get(seedUri) : undefined

  return (
    <Dialog.Outer control={control} onClose={close}>
      <Dialog.Handle />
      <Dialog.Inner label="For You" style={{maxWidth: 640}}>
        <View style={[a.gap_sm]}>
          <View
            style={[a.flex_row, a.align_center, a.justify_between, a.gap_sm]}>
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              {state.history.length > 0 ? (
                <Button
                  label="Back"
                  size="small"
                  variant="ghost"
                  color="secondary"
                  onPress={goBack}>
                  <ButtonText>← Back</ButtonText>
                </Button>
              ) : null}
              <Text style={[a.text_lg, a.font_bold, t.atoms.text]}>
                For You
              </Text>
            </View>
            <View style={[a.flex_row, a.gap_xs]}>
              <Button
                label="Also liked"
                size="small"
                variant={state.tab === 'also-liked' ? 'solid' : 'ghost'}
                color={state.tab === 'also-liked' ? 'primary' : 'secondary'}
                onPress={() => setTab('also-liked')}>
                <ButtonText>Also liked</ButtonText>
              </Button>
              <Button
                label="Why recommended"
                size="small"
                variant={state.tab === 'explain' ? 'solid' : 'ghost'}
                color={state.tab === 'explain' ? 'primary' : 'secondary'}
                onPress={() => setTab('explain')}>
                <ButtonText>Why recommended</ButtonText>
              </Button>
            </View>
          </View>

          <ScrollView style={{maxHeight: 540}}>
            {loading ? (
              <View style={[a.py_2xl, a.align_center, a.justify_center]}>
                <Loader size="lg" />
              </View>
            ) : error ? (
              <View style={[a.p_md, a.rounded_md, t.atoms.bg_contrast_50]}>
                <Text style={[a.text_sm, t.atoms.text]}>{error}</Text>
              </View>
            ) : state.tab === 'also-liked' ? (
              <View>
                {seedPost ? (
                  <>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                        a.mb_xs,
                      ]}>
                      Selected post
                    </Text>
                    <ModalPostCard
                      post={seedPost}
                      seed
                      hideChain
                      onChain={url => pushPost(url, 'also-liked')}
                      onNavigate={close}
                    />
                  </>
                ) : null}

                {alsoLikedEmptyMsg ? (
                  <View style={[a.p_md, a.rounded_md, t.atoms.bg_contrast_50]}>
                    <Text style={[a.text_sm, t.atoms.text]}>
                      {alsoLikedEmptyMsg}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                        a.mt_sm,
                        a.mb_xs,
                      ]}>
                      People who liked this also liked
                    </Text>
                    {alsoLikedUris.map(uri => {
                      const p = postCacheRef.current.get(uri)
                      if (!p) return null
                      return (
                        <ModalPostCard
                          key={uri}
                          post={p}
                          onChain={url => pushPost(url, 'also-liked')}
                          onNavigate={close}
                        />
                      )
                    })}
                    {alsoLikedCursor ? (
                      <View style={[a.align_center, a.py_sm]}>
                        <Button
                          label="Load more"
                          size="small"
                          variant="solid"
                          color="secondary"
                          disabled={loadingMore}
                          onPress={() =>
                            void loadAlsoLiked(state.postUrl, alsoLikedCursor)
                          }>
                          <ButtonText>
                            {loadingMore ? 'Loading…' : 'More ↓'}
                          </ButtonText>
                        </Button>
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            ) : (
              <View>
                {seedPost ? (
                  <>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                        a.mb_xs,
                      ]}>
                      Explained post
                    </Text>
                    <ModalPostCard
                      post={seedPost}
                      seed
                      onChain={url => pushPost(url, 'also-liked')}
                      onNavigate={close}
                    />
                  </>
                ) : null}

                {explainSources.filter(s => postCacheRef.current.has(s.item))
                  .length === 0 ? (
                  <View style={[a.p_md, a.rounded_md, t.atoms.bg_contrast_50]}>
                    <Text style={[a.text_sm, t.atoms.text]}>
                      For You didn't recommend this post based on your recent
                      likes.
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                        a.mt_sm,
                        a.mb_xs,
                      ]}>
                      Your likes that led to this
                    </Text>
                    {explainSources.map(src => {
                      const p = postCacheRef.current.get(src.item)
                      if (!p) return null
                      const n = src.num_coraters || 0
                      const label = `${n} ${n === 1 ? 'person' : 'people'} also liked the explained post`
                      return (
                        <ModalPostCard
                          key={src.item}
                          post={p}
                          meta={label}
                          onChain={url => pushPost(url, 'also-liked')}
                          onNavigate={close}
                        />
                      )
                    })}
                  </>
                )}

                {explainCoraters.length > 0 ? (
                  <>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                        a.mt_md,
                        a.mb_xs,
                      ]}>
                      People who connected your likes to this post
                    </Text>
                    {explainCoraters.map(c => {
                      const did = atUriToDid(c.user)
                      const prof = profileCacheRef.current.get(did)
                      const handle =
                        prof?.handle && prof.handle !== 'handle.invalid'
                          ? prof.handle
                          : ''
                      const label = prof?.displayName || handle || did
                      return (
                        <Link
                          key={did}
                          to={`/profile/${encodeURIComponent(handle || did)}`}
                          label={label}
                          onPress={close}
                          style={[
                            a.flex_row,
                            a.align_center,
                            a.gap_sm,
                            a.py_xs,
                          ]}>
                          {prof?.avatar ? (
                            <Image
                              source={{uri: prof.avatar}}
                              style={{width: 24, height: 24, borderRadius: 12}}
                              accessibilityIgnoresInvertColors
                            />
                          ) : null}
                          <Text
                            style={[a.text_sm, a.font_semi_bold, t.atoms.text]}>
                            {label}
                          </Text>
                          {handle ? (
                            <Text
                              style={[a.text_xs, t.atoms.text_contrast_medium]}>
                              @{handle}
                            </Text>
                          ) : null}
                          {c.num_common_likes ? (
                            <Text
                              style={[a.text_xs, t.atoms.text_contrast_medium]}>
                              · {c.num_common_likes} shared likes
                            </Text>
                          ) : null}
                        </Link>
                      )
                    })}
                  </>
                ) : null}
              </View>
            )}
          </ScrollView>
        </View>
        <Dialog.Close />
      </Dialog.Inner>
    </Dialog.Outer>
  )
}

import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {Pressable, View} from 'react-native'
import {type Client} from '@atproto/lex'
import {type AtIdentifierString, type AtUriString} from '@atproto/syntax'

import {useSetPostTitle} from '#/lib/hooks/useSetPostTitle'
import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
} from '#/lib/routes/types'
import {makeRecordUri} from '#/lib/strings/url-helpers'
import {usePostQuery} from '#/state/queries/post'
import {useAppviewClient, usePdsClient, useSession} from '#/state/session'
import {Post} from '#/view/com/post/Post'
import {ProfileCardWithFollowBtn} from '#/view/com/profile/ProfileCard'
import {List} from '#/view/com/util/List'
import {atoms as a, useTheme} from '#/alf'
import {ButtonText} from '#/components/Button'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {ListFooter, ListMaybePlaceholder} from '#/components/Lists'
import {Text} from '#/components/Typography'
import {app} from '#/lexicons'
import {
  type ExplainCorater,
  type ExplainSourceItem,
  ForYouApiError,
  fyAlsoLiked,
  fyExplainPost,
  fyPostContext,
  type PostContextFreeQuota,
  type PostContextItem,
  type PostContextQuotedItem,
} from './api'

function atUriToDid(uri: string): string {
  if (!uri || !uri.startsWith('at://')) return uri || ''
  return uri.slice(5).split('/')[0]
}

async function hydratePosts(
  client: Client,
  uris: string[],
): Promise<Map<string, app.bsky.feed.defs.PostView>> {
  const result = new Map<string, app.bsky.feed.defs.PostView>()
  const unique = Array.from(new Set(uris.filter(u => u.startsWith('at://'))))
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25) as AtUriString[]
    try {
      const res = await client.call(app.bsky.feed.getPosts, {uris: batch})
      for (const p of res.posts) {
        result.set(p.uri, p)
      }
    } catch {
      // ignore individual batch failures
    }
  }
  return result
}

async function hydrateProfiles(
  client: Client,
  dids: string[],
): Promise<Map<string, app.bsky.actor.defs.ProfileViewDetailed>> {
  const result = new Map<string, app.bsky.actor.defs.ProfileViewDetailed>()
  const unique = Array.from(new Set(dids.filter(Boolean)))
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25) as AtIdentifierString[]
    try {
      const res = await client.call(app.bsky.actor.getProfiles, {actors: batch})
      for (const p of res.profiles) {
        result.set(p.did, p)
      }
    } catch {
      // ignore individual batch failures
    }
  }
  return result
}

function SectionHeading({title, subtitle}: {title: string; subtitle?: string}) {
  const t = useTheme()
  return (
    <View
      style={[
        a.px_lg,
        a.py_sm,
        a.border_b,
        t.atoms.bg_contrast_25,
        t.atoms.border_contrast_low,
      ]}>
      <Text style={[a.text_sm, a.font_bold, t.atoms.text]}>{title}</Text>
      {subtitle ? (
        <Text style={[a.text_xs, t.atoms.text_contrast_medium, a.mt_2xs]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}

function AlsoLikedTab({
  postUrl,
  seedPost,
  active,
}: {
  postUrl: string
  seedPost?: app.bsky.feed.defs.PostView
  active: boolean
}) {
  const appviewClient = useAppviewClient()
  const [posts, setPosts] = useState<app.bsky.feed.defs.PostView[]>([])
  const [cursor, setCursor] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [emptyMessage, setEmptyMessage] = useState('')
  const reqSeqRef = useRef(0)

  const load = useCallback(
    async (nextCursor?: string) => {
      const seq = ++reqSeqRef.current
      if (nextCursor) {
        setLoadingMore(true)
      } else {
        setLoading(true)
        setError('')
        setEmptyMessage('')
      }
      try {
        const data = await fyAlsoLiked(postUrl, nextCursor)
        if (seq !== reqSeqRef.current) return
        const uris = (data.feed || []).map(r => r.post).filter(Boolean)
        const hydrated = await hydratePosts(appviewClient, uris)
        if (seq !== reqSeqRef.current) return
        const resolved = uris
          .map(u => hydrated.get(u))
          .filter((p): p is app.bsky.feed.defs.PostView => Boolean(p))
        setPosts(prev => {
          if (!nextCursor) return resolved
          const seen = new Set(prev.map(p => p.uri))
          return [...prev, ...resolved.filter(p => !seen.has(p.uri))]
        })
        setCursor(data.cursor || '')
        if (!nextCursor) {
          if (data.num_input_ratings === 0) {
            setEmptyMessage(
              'This post is not in the For You database yet (or is older than 90 days).',
            )
          } else if (resolved.length === 0 && !data.cursor) {
            setEmptyMessage('No co-liked posts found for this post yet.')
          }
        }
        setHasLoaded(true)
      } catch (err) {
        if (seq !== reqSeqRef.current) return
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load recommendations.',
        )
        setHasLoaded(true)
      } finally {
        if (seq === reqSeqRef.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [postUrl, appviewClient],
  )

  useEffect(() => {
    if (active && !hasLoaded && !loading && !error) {
      void load()
    }
  }, [active, hasLoaded, loading, error, load])

  const onEndReached = useCallback(() => {
    if (loading || loadingMore || !cursor) return
    void load(cursor)
  }, [loading, loadingMore, cursor, load])

  const listHeader = useMemo(() => {
    return (
      <View>
        {seedPost ? (
          <>
            <SectionHeading title="Selected post" />
            <Post post={seedPost} hideTopBorder />
          </>
        ) : null}
        <SectionHeading title="People who liked ☝️ also liked 👇" />
      </View>
    )
  }, [seedPost])

  if (loading || error || (hasLoaded && posts.length === 0)) {
    return (
      <Layout.Center>
        {seedPost ? (
          <>
            <SectionHeading title="Selected post" />
            <Post post={seedPost} hideTopBorder />
          </>
        ) : null}
        <ListMaybePlaceholder
          isLoading={loading}
          isError={Boolean(error)}
          emptyType="results"
          emptyMessage={emptyMessage || 'No co-liked posts found yet.'}
          errorMessage={error}
          onRetry={() => load()}
          topBorder={false}
          sideBorders={false}
        />
      </Layout.Center>
    )
  }

  return (
    <List
      data={posts}
      renderItem={({
        item,
        index,
      }: {
        item: app.bsky.feed.defs.PostView
        index: number
      }) => <Post post={item} hideTopBorder={index === 0} />}
      keyExtractor={(item: app.bsky.feed.defs.PostView) => item.uri}
      ListHeaderComponent={listHeader}
      ListFooterComponent={
        <ListFooter
          isFetchingNextPage={loadingMore}
          hasNextPage={Boolean(cursor)}
          onRetry={() => load(cursor)}
          showEndMessage={!cursor && posts.length > 0}
        />
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.8}
      desktopFixedHeight
      sideBorders={false}
    />
  )
}

type ExplainListRow =
  | {type: 'section'; key: string; title: string; subtitle?: string}
  | {type: 'seed'; key: string; post: app.bsky.feed.defs.PostView}
  | {
      type: 'sourcePost'
      key: string
      post: app.bsky.feed.defs.PostView
      meta: string
    }
  | {type: 'empty'; key: string; message: string}
  | {
      type: 'corater'
      key: string
      profile: app.bsky.actor.defs.ProfileViewDetailed
      sharedLikes?: number
    }

function ExplainTab({
  postUrl,
  seedPost,
  active,
}: {
  postUrl: string
  seedPost?: app.bsky.feed.defs.PostView
  active: boolean
}) {
  const t = useTheme()
  const {hasSession} = useSession()
  const pdsClient = usePdsClient()
  const appviewClient = useAppviewClient()
  const [loading, setLoading] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState<ExplainListRow[]>([])
  const reqSeqRef = useRef(0)

  const load = useCallback(async () => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    setError('')

    if (!hasSession) {
      setLoading(false)
      setHasLoaded(true)
      setError('Sign in to see why For You recommended this post.')
      return
    }

    try {
      const data = await fyExplainPost(pdsClient, postUrl)
      if (seq !== reqSeqRef.current) return
      const sources: ExplainSourceItem[] = data.source_items || []
      const coraters: ExplainCorater[] = data.source_coraters || []

      const [hydratedPosts, hydratedProfiles] = await Promise.all([
        hydratePosts(
          appviewClient,
          [data.item || '', ...sources.map(s => s.item)].filter(Boolean),
        ),
        hydrateProfiles(
          appviewClient,
          coraters.map(c => atUriToDid(c.user)).filter(Boolean),
        ),
      ])
      if (seq !== reqSeqRef.current) return

      const nextRows: ExplainListRow[] = []
      const explainedPost =
        seedPost || (data.item ? hydratedPosts.get(data.item) : undefined)
      if (explainedPost) {
        nextRows.push({
          type: 'section',
          key: 'sec-seed',
          title: 'Explained post',
        })
        nextRows.push({
          type: 'seed',
          key: `seed-${explainedPost.uri}`,
          post: explainedPost,
        })
      }

      const resolvedSources = sources
        .map(src => ({src, post: hydratedPosts.get(src.item)}))
        .filter(
          (
            x,
          ): x is {
            src: ExplainSourceItem
            post: app.bsky.feed.defs.PostView
          } => Boolean(x.post),
        )

      if (resolvedSources.length === 0) {
        nextRows.push({
          type: 'empty',
          key: 'empty-explain',
          message:
            "For You didn't recommend this post based on your recent likes. Either your recent likes don't overlap with people who liked this post, or the post is outside the active window.",
        })
      } else {
        nextRows.push({
          type: 'section',
          key: 'sec-sources',
          title: 'Your likes that led to this',
          subtitle:
            'You liked these posts, and people who liked them went on to like the post above.',
        })
        for (const {src, post} of resolvedSources) {
          const n = src.num_coraters || 0
          nextRows.push({
            type: 'sourcePost',
            key: `src-${post.uri}`,
            post,
            meta: `${n} ${n === 1 ? 'person' : 'people'} also liked the explained post`,
          })
        }
      }

      const resolvedCoraters = coraters
        .map(c => ({c, profile: hydratedProfiles.get(atUriToDid(c.user))}))
        .filter(
          (
            x,
          ): x is {
            c: ExplainCorater
            profile: app.bsky.actor.defs.ProfileViewDetailed
          } => Boolean(x.profile),
        )

      if (resolvedCoraters.length > 0) {
        nextRows.push({
          type: 'section',
          key: 'sec-coraters',
          title: 'People who connected your likes to this post',
        })
        for (const {c, profile} of resolvedCoraters) {
          nextRows.push({
            type: 'corater',
            key: `corater-${profile.did}`,
            profile,
            sharedLikes: c.num_common_likes,
          })
        }
      }

      setRows(nextRows)
      setHasLoaded(true)
    } catch (err) {
      if (seq !== reqSeqRef.current) return
      setError(
        err instanceof ForYouApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not explain this post.',
      )
      setHasLoaded(true)
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false)
      }
    }
  }, [hasSession, pdsClient, appviewClient, postUrl, seedPost])

  useEffect(() => {
    if (active && !hasLoaded && !loading && !error) {
      void load()
    }
  }, [active, hasLoaded, loading, error, load])

  if (loading || error) {
    return (
      <Layout.Center>
        <ListMaybePlaceholder
          isLoading={loading}
          isError={Boolean(error)}
          emptyType="results"
          errorMessage={error}
          onRetry={() => load()}
          topBorder={false}
          sideBorders={false}
        />
      </Layout.Center>
    )
  }

  return (
    <List
      data={rows}
      keyExtractor={(item: ExplainListRow) => item.key}
      renderItem={({item}: {item: ExplainListRow}) => {
        switch (item.type) {
          case 'section':
            return (
              <SectionHeading title={item.title} subtitle={item.subtitle} />
            )
          case 'seed':
            return <Post post={item.post} hideTopBorder />
          case 'sourcePost':
            return (
              <View>
                <View style={[a.px_lg, a.pt_sm]}>
                  <Text
                    style={[
                      a.text_xs,
                      a.font_semi_bold,
                      t.atoms.text_contrast_medium,
                    ]}>
                    {item.meta}
                  </Text>
                </View>
                <Post post={item.post} hideTopBorder />
              </View>
            )
          case 'empty':
            return (
              <View style={[a.p_lg]}>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                  {item.message}
                </Text>
              </View>
            )
          case 'corater':
            return (
              <View>
                {item.sharedLikes ? (
                  <View style={[a.px_lg, a.pt_xs]}>
                    <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
                      {item.sharedLikes} shared{' '}
                      {item.sharedLikes === 1 ? 'like' : 'likes'}
                    </Text>
                  </View>
                ) : null}
                <ProfileCardWithFollowBtn profile={item.profile} noBorder />
              </View>
            )
        }
      }}
      desktopFixedHeight
      sideBorders={false}
    />
  )
}

function FreeQuotaBanner({quota}: {quota: PostContextFreeQuota}) {
  const t = useTheme()
  const subscribeUrl = quota.subscribe_url || 'https://foryou.club/turbo'
  return (
    <View
      style={[
        a.px_lg,
        a.py_sm,
        a.border_b,
        a.flex_row,
        a.align_center,
        a.justify_between,
        a.gap_md,
        t.atoms.bg_contrast_25,
        t.atoms.border_contrast_low,
      ]}>
      <View style={[a.flex_1]}>
        <Text style={[a.text_xs, a.font_semi_bold, t.atoms.text]}>
          {quota.remaining} of {quota.limit} free context lookups left this week
        </Text>
        <Text style={[a.text_xs, t.atoms.text_contrast_medium, a.mt_2xs]}>
          Get For You Turbo ($5/month) for unlimited lookups.
        </Text>
      </View>
      <Link
        to={subscribeUrl}
        label="Get Turbo"
        variant="solid"
        color="primary"
        size="tiny">
        <ButtonText>Get Turbo</ButtonText>
      </Link>
    </View>
  )
}

type ContextPostRow = {
  key: string
  post: app.bsky.feed.defs.PostView
  meta: string
}

type PostContextSubTab = 'prior' | 'quoted'

function PostContextTabBar({
  selected,
  onSelect,
  priorCount,
  quotedCount,
}: {
  selected: PostContextSubTab
  onSelect: (tab: PostContextSubTab) => void
  priorCount: number
  quotedCount: number
}) {
  const t = useTheme()
  const tabs: Array<{id: PostContextSubTab; label: string}> = [
    {
      id: 'prior',
      label: priorCount > 0 ? `Prior likes (${priorCount})` : 'Prior likes',
    },
    {
      id: 'quoted',
      label: quotedCount > 0 ? `Most quoted (${quotedCount})` : 'Most quoted',
    },
  ]
  return (
    <View
      role="tablist"
      style={[a.flex_row, a.border_b, t.atoms.border_contrast_low, t.atoms.bg]}>
      {tabs.map(tab => {
        const isActive = selected === tab.id
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{selected: isActive}}
            onPress={() => onSelect(tab.id)}
            style={[
              a.flex_1,
              a.align_center,
              a.justify_center,
              a.py_md,
              a.px_sm,
              {
                borderBottomWidth: 3,
                borderBottomColor: isActive
                  ? t.palette.primary_500
                  : 'transparent',
              },
            ]}>
            <Text
              style={[
                a.text_sm,
                isActive ? a.font_bold : a.font_semi_bold,
                isActive ? t.atoms.text : t.atoms.text_contrast_medium,
              ]}>
              {tab.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function PostContextTab({
  postUrl,
  seedPost,
  active,
}: {
  postUrl: string
  seedPost?: app.bsky.feed.defs.PostView
  active: boolean
}) {
  const t = useTheme()
  const {hasSession} = useSession()
  const pdsClient = usePdsClient()
  const appviewClient = useAppviewClient()
  const [subTab, setSubTab] = useState<PostContextSubTab>('prior')
  const [priorRows, setPriorRows] = useState<ContextPostRow[]>([])
  const [quotedRows, setQuotedRows] = useState<ContextPostRow[]>([])
  const [freeQuota, setFreeQuota] = useState<PostContextFreeQuota | null>(null)
  const [loading, setLoading] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [turboSubscribeUrl, setTurboSubscribeUrl] = useState('')
  const [emptyMessage, setEmptyMessage] = useState('')
  const reqSeqRef = useRef(0)

  const load = useCallback(async () => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    setError('')
    setTurboSubscribeUrl('')
    setEmptyMessage('')

    if (!hasSession) {
      setLoading(false)
      setHasLoaded(true)
      setError('Sign in to find context for this post.')
      return
    }

    try {
      const data = await fyPostContext(pdsClient, postUrl)
      if (seq !== reqSeqRef.current) return
      setFreeQuota(data.free_quota || null)
      const rawPrior: PostContextItem[] = data.feed || []
      const rawQuoted: PostContextQuotedItem[] = data.quoted_feed || []
      const allUris = [
        ...rawPrior.map(r => r.post),
        ...rawQuoted.map(r => r.post),
      ].filter(Boolean)
      const hydrated = await hydratePosts(appviewClient, allUris)
      if (seq !== reqSeqRef.current) return

      const numInput = data.num_input_ratings || 0
      const resolvedPrior: ContextPostRow[] = []
      for (const item of rawPrior) {
        const post = hydrated.get(item.post)
        if (post) {
          const n = item.num_coraters || 0
          const meta =
            n > 0
              ? numInput > 0
                ? `${n} of ${numInput} likers liked this beforehand`
                : `${n} ${n === 1 ? 'liker' : 'likers'} liked this beforehand`
              : ''
          resolvedPrior.push({key: `prior-${post.uri}`, post, meta})
        }
      }

      const resolvedQuoted: ContextPostRow[] = []
      for (const item of rawQuoted) {
        const post = hydrated.get(item.post)
        if (post) {
          const numQuotes = item.num_quote_posts || 0
          const totalLikes = item.total_corater_likes || 0
          const quoteWord = numQuotes === 1 ? 'quote post' : 'quote posts'
          const meta = `Quoted by ${numQuotes} prior-liked ${quoteWord} · ${totalLikes} co-liker likes on quotes`
          resolvedQuoted.push({key: `quoted-${post.uri}`, post, meta})
        }
      }

      setPriorRows(resolvedPrior)
      setQuotedRows(resolvedQuoted)
      if (data.num_input_ratings === 0) {
        setEmptyMessage(
          'This post is not in the For You database yet (or is older than 90 days).',
        )
      } else if (resolvedPrior.length === 0 && resolvedQuoted.length === 0) {
        setEmptyMessage('No clear prior context found for this post yet.')
      }
      setHasLoaded(true)
    } catch (err) {
      if (seq !== reqSeqRef.current) return
      if (
        err instanceof ForYouApiError &&
        err.code === 'TurboSubscriptionRequired'
      ) {
        setTurboSubscribeUrl(err.subscribeUrl || 'https://foryou.club/turbo')
        setError(err.message)
      } else {
        setError(
          err instanceof Error ? err.message : 'Could not load post context.',
        )
      }
      setHasLoaded(true)
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false)
      }
    }
  }, [hasSession, pdsClient, appviewClient, postUrl])

  useEffect(() => {
    if (active && !hasLoaded && !loading && !error) {
      void load()
    }
  }, [active, hasLoaded, loading, error, load])

  const activeRows = subTab === 'quoted' ? quotedRows : priorRows

  const listHeader = useMemo(() => {
    return (
      <View>
        {freeQuota ? <FreeQuotaBanner quota={freeQuota} /> : null}
        {seedPost ? (
          <>
            <SectionHeading title="Selected post" />
            <Post post={seedPost} hideTopBorder />
          </>
        ) : null}
        <PostContextTabBar
          selected={subTab}
          onSelect={setSubTab}
          priorCount={priorRows.length}
          quotedCount={quotedRows.length}
        />
        <SectionHeading
          title={
            subTab === 'quoted'
              ? 'Most quoted in prior likes'
              : 'Likely context'
          }
          subtitle={
            subTab === 'quoted'
              ? 'Posts quoted by the quote posts that likers liked beforehand.'
              : 'Posts that people who liked this post liked beforehand.'
          }
        />
      </View>
    )
  }, [seedPost, freeQuota, subTab, priorRows.length, quotedRows.length])

  if (turboSubscribeUrl) {
    return (
      <Layout.Center>
        {seedPost ? (
          <>
            <SectionHeading title="Selected post" />
            <Post post={seedPost} hideTopBorder />
          </>
        ) : null}
        <View style={[a.p_xl, a.gap_md, a.align_start]}>
          <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
            For You Turbo perk
          </Text>
          <Text
            style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            {error || 'Post context is a For You Turbo perk ($5/month).'} Find
            the original post or news behind a subtweet based on what its likers
            liked right beforehand.
          </Text>
          <Link
            to={turboSubscribeUrl}
            label="Get For You Turbo"
            variant="solid"
            color="primary"
            size="small">
            <ButtonText>Get For You Turbo</ButtonText>
          </Link>
        </View>
      </Layout.Center>
    )
  }

  if (
    loading ||
    error ||
    (hasLoaded && priorRows.length === 0 && quotedRows.length === 0)
  ) {
    return (
      <Layout.Center>
        {freeQuota ? <FreeQuotaBanner quota={freeQuota} /> : null}
        {seedPost ? (
          <>
            <SectionHeading title="Selected post" />
            <Post post={seedPost} hideTopBorder />
          </>
        ) : null}
        <ListMaybePlaceholder
          isLoading={loading}
          isError={Boolean(error)}
          emptyType="results"
          emptyMessage={
            emptyMessage || 'No clear prior context found for this post yet.'
          }
          errorMessage={error}
          onRetry={() => load()}
          topBorder={false}
          sideBorders={false}
        />
      </Layout.Center>
    )
  }

  return (
    <List
      data={activeRows}
      renderItem={({item, index}: {item: ContextPostRow; index: number}) => (
        <View
          style={
            index > 0 ? [a.border_t, t.atoms.border_contrast_low] : undefined
          }>
          {item.meta ? (
            <View style={[a.px_lg, a.pt_sm]}>
              <Text
                style={[
                  a.text_xs,
                  a.font_semi_bold,
                  t.atoms.text_contrast_medium,
                ]}>
                {item.meta}
              </Text>
            </View>
          ) : null}
          <Post post={item.post} hideTopBorder />
        </View>
      )}
      keyExtractor={(item: ContextPostRow) => item.key}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <View style={[a.p_xl]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {subTab === 'quoted'
              ? 'None of the top prior-liked posts are quote posts.'
              : 'No prior-liked posts found.'}
          </Text>
        </View>
      }
      ListFooterComponent={
        <ListFooter
          isFetchingNextPage={false}
          hasNextPage={false}
          showEndMessage={activeRows.length > 0}
        />
      }
      desktopFixedHeight
      sideBorders={false}
    />
  )
}

export function PostAlsoLikedScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'PostAlsoLiked'>) {
  const {name, rkey} = route.params
  const uri = makeRecordUri(name, 'app.bsky.feed.post', rkey)
  const {data: seedPost} = usePostQuery(uri)
  useSetPostTitle(seedPost?.author)
  const postUrl = `https://bsky.app/profile/${encodeURIComponent(name)}/post/${encodeURIComponent(rkey)}`

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Also liked</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <AlsoLikedTab postUrl={postUrl} seedPost={seedPost} active />
    </Layout.Screen>
  )
}

export function PostContextScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'PostContext'>) {
  const {name, rkey} = route.params
  const uri = makeRecordUri(name, 'app.bsky.feed.post', rkey)
  const {data: seedPost} = usePostQuery(uri)
  useSetPostTitle(seedPost?.author)
  const postUrl = `https://bsky.app/profile/${encodeURIComponent(name)}/post/${encodeURIComponent(rkey)}`

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Context</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <PostContextTab postUrl={postUrl} seedPost={seedPost} active />
    </Layout.Screen>
  )
}

export function PostExplainScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'PostExplain'>) {
  const {name, rkey} = route.params
  const uri = makeRecordUri(name, 'app.bsky.feed.post', rkey)
  const {data: seedPost} = usePostQuery(uri)
  useSetPostTitle(seedPost?.author)
  const postUrl = `https://bsky.app/profile/${encodeURIComponent(name)}/post/${encodeURIComponent(rkey)}`

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Why recommended</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <ExplainTab postUrl={postUrl} seedPost={seedPost} active />
    </Layout.Screen>
  )
}

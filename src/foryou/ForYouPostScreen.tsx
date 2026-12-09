import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {View} from 'react-native'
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
import {Pager} from '#/view/com/pager/Pager'
import {TabBar} from '#/view/com/pager/TabBar'
import {Post} from '#/view/com/post/Post'
import {ProfileCardWithFollowBtn} from '#/view/com/profile/ProfileCard'
import {List} from '#/view/com/util/List'
import {atoms as a, useTheme, web} from '#/alf'
import * as Layout from '#/components/Layout'
import {ListFooter, ListMaybePlaceholder} from '#/components/Lists'
import {Text} from '#/components/Typography'
import {app} from '#/lexicons'
import {
  type ExplainCorater,
  type ExplainSourceItem,
  ForYouApiError,
  fyAlsoLiked,
  fyExplainPost,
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
    if (active && !hasLoaded && !loading) {
      void load()
    }
  }, [active, hasLoaded, loading, load])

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
          onRetry={() => void load()}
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
          onRetry={() => void load(cursor)}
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
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false)
      }
    }
  }, [hasSession, pdsClient, appviewClient, postUrl, seedPost])

  useEffect(() => {
    if (active && !hasLoaded && !loading) {
      void load()
    }
  }, [active, hasLoaded, loading, load])

  if (loading || error) {
    return (
      <Layout.Center>
        <ListMaybePlaceholder
          isLoading={loading}
          isError={Boolean(error)}
          emptyType="results"
          errorMessage={error}
          onRetry={() => void load()}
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

function ForYouPostScreenInner({
  name,
  rkey,
  initialTab,
}: {
  name: string
  rkey: string
  initialTab: 0 | 1
}) {
  const uri = makeRecordUri(name, 'app.bsky.feed.post', rkey)
  const {data: seedPost} = usePostQuery(uri)
  useSetPostTitle(seedPost?.author)
  const [activeTab, setActiveTab] = useState<number>(initialTab)

  const postUrl = `https://bsky.app/profile/${encodeURIComponent(name)}/post/${encodeURIComponent(rkey)}`

  const header = (
    <Layout.Header.Outer noBottomBorder>
      <Layout.Header.BackButton />
      <Layout.Header.Content>
        <Layout.Header.TitleText>For You</Layout.Header.TitleText>
        <Layout.Header.SubtitleText>
          {activeTab === 0 ? 'Also liked' : 'Why recommended'}
        </Layout.Header.SubtitleText>
      </Layout.Header.Content>
      <Layout.Header.Slot />
    </Layout.Header.Outer>
  )

  const sections = useMemo(
    () => [
      {
        title: 'Also liked',
        component: (
          <AlsoLikedTab
            postUrl={postUrl}
            seedPost={seedPost}
            active={activeTab === 0}
          />
        ),
      },
      {
        title: 'Why recommended',
        component: (
          <ExplainTab
            postUrl={postUrl}
            seedPost={seedPost}
            active={activeTab === 1}
          />
        ),
      },
    ],
    [postUrl, seedPost, activeTab],
  )

  return (
    <Layout.Screen>
      <Pager
        key={`${name}-${rkey}-${initialTab}`}
        onPageSelected={setActiveTab}
        renderTabBar={props => (
          <Layout.Center style={[a.z_10, web([a.sticky, {top: 0}])]}>
            {header}
            <TabBar items={sections.map(s => s.title)} {...props} />
          </Layout.Center>
        )}
        initialPage={initialTab}>
        {sections.map((section, i) => (
          <View key={i}>{section.component}</View>
        ))}
      </Pager>
    </Layout.Screen>
  )
}

export function PostAlsoLikedScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'PostAlsoLiked'>) {
  return (
    <ForYouPostScreenInner
      name={route.params.name}
      rkey={route.params.rkey}
      initialTab={0}
    />
  )
}

export function PostExplainScreen({
  route,
}: NativeStackScreenProps<CommonNavigatorParams, 'PostExplain'>) {
  return (
    <ForYouPostScreenInner
      name={route.params.name}
      rkey={route.params.rkey}
      initialTab={1}
    />
  )
}

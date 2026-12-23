import {useCallback, useEffect, useMemo, useState} from 'react'

import {type ThreadItem} from '#/state/queries/usePostThread/types'
import {usePdsClient, useSession} from '#/state/session'
import {
  fySortReplies,
  type ReplySortReplyInput,
  type ReplySortResultItem,
} from './api'
import {
  computeCustomScore,
  readStoredBool,
  readStoredPreset,
  readStoredWeights,
  REPLY_SORT_PRESETS,
  type ReplySortPresetId,
  type ReplySortWeights,
  STORAGE_REPLY_SORT_ENABLED,
  STORAGE_REPLY_SORT_PRESET,
  STORAGE_REPLY_SORT_SHOW_DOT,
  STORAGE_REPLY_SORT_WEIGHTS,
  writeStoredString,
} from './replySortConfig'

export function usePersonalizedReplySort(items: ThreadItem[], sort: string) {
  const {hasSession, currentAccount} = useSession()
  const pdsClient = usePdsClient()
  const [enabled, setEnabledState] = useState<boolean>(() =>
    readStoredBool(STORAGE_REPLY_SORT_ENABLED, true),
  )
  const [showDot, setShowDotState] = useState<boolean>(() =>
    readStoredBool(STORAGE_REPLY_SORT_SHOW_DOT, true),
  )
  const [preset, setPresetState] = useState<ReplySortPresetId>(readStoredPreset)
  const [weights, setWeightsState] = useState<ReplySortWeights>(() =>
    readStoredWeights(readStoredPreset()),
  )
  const [metaByUri, setMetaByUri] = useState<Map<
    string,
    ReplySortResultItem
  > | null>(null)

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    writeStoredString(STORAGE_REPLY_SORT_ENABLED, next ? 'true' : 'false')
  }, [])

  const setShowDot = useCallback((next: boolean) => {
    setShowDotState(next)
    writeStoredString(STORAGE_REPLY_SORT_SHOW_DOT, next ? 'true' : 'false')
  }, [])

  const selectPreset = useCallback(
    (next: Exclude<ReplySortPresetId, 'custom'>) => {
      const nextWeights = {...REPLY_SORT_PRESETS[next].weights}
      setPresetState(next)
      setWeightsState(nextWeights)
      writeStoredString(STORAGE_REPLY_SORT_PRESET, next)
      writeStoredString(STORAGE_REPLY_SORT_WEIGHTS, JSON.stringify(nextWeights))
    },
    [],
  )

  const setWeight = useCallback((key: string, value: number) => {
    setPresetState('custom')
    writeStoredString(STORAGE_REPLY_SORT_PRESET, 'custom')
    setWeightsState(prev => {
      const next = {...prev, [key]: value}
      writeStoredString(STORAGE_REPLY_SORT_WEIGHTS, JSON.stringify(next))
      return next
    })
  }, [])

  // Fetch scores whenever signed in and either resorting or showing dots is active.
  const shouldFetch = hasSession && (enabled || showDot)
  // Apply resorting when signed in, enabled, and using 'top' sort.
  const shouldResort = hasSession && enabled && sort === 'top'

  const {anchorUri, anchorAuthorDid, replyInputs, requestKey} = useMemo(() => {
    let aUri = ''
    let aAuthor = ''
    const inputs: ReplySortReplyInput[] = []
    for (const it of items) {
      if (it.type === 'threadPost') {
        if (it.ui.isAnchor || it.depth === 0) {
          aUri = it.uri
          aAuthor = it.value.post.author.did
        } else if (it.depth >= 1) {
          const createdIso =
            it.value.post.record.createdAt || it.value.post.indexedAt
          const createdSec = createdIso
            ? Math.floor(Date.parse(createdIso) / 1000) || undefined
            : undefined
          inputs.push({
            uri: it.uri,
            author_did: it.value.post.author.did,
            like_count: it.value.post.likeCount || 0,
            created_at: createdSec,
          })
        }
      }
    }
    const key =
      aUri && inputs.length >= 1
        ? `${currentAccount?.did || ''}|${aUri}|${inputs.map(r => r.uri).join(',')}`
        : ''
    return {
      anchorUri: aUri,
      anchorAuthorDid: aAuthor,
      replyInputs: inputs,
      requestKey: key,
    }
  }, [items, currentAccount?.did])

  useEffect(() => {
    if (!shouldFetch || !requestKey) {
      setMetaByUri(null)
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      cancelled = true
    }, 4000)

    void fySortReplies(pdsClient, {
      root_uri: anchorUri,
      root_author_did: anchorAuthorDid,
      replies: replyInputs,
    })
      .then(res => {
        clearTimeout(timer)
        if (cancelled) return
        if (!res.model_ready || !res.viewer_in_model || !res.results?.length) {
          setMetaByUri(null)
          return
        }
        const map = new Map<string, ReplySortResultItem>()
        for (const r of res.results) {
          if (r.uri) {
            map.set(r.uri, r)
          }
        }
        setMetaByUri(map.size > 0 ? map : null)
      })
      .catch(() => {
        clearTimeout(timer)
        if (!cancelled) setMetaByUri(null)
      })

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    shouldFetch,
    requestKey,
    pdsClient,
    anchorUri,
    anchorAuthorDid,
    replyInputs,
  ])

  const scoresByUri = useMemo(() => {
    if (!metaByUri || metaByUri.size === 0) return null
    const map = new Map<string, number>()
    for (const [uri, meta] of metaByUri.entries()) {
      const s = computeCustomScore(meta, weights)
      if (s !== null) {
        map.set(uri, s)
      }
    }
    return map.size > 0 ? map : null
  }, [metaByUri, weights])

  const sortedItems = useMemo(() => {
    if (!shouldResort || !scoresByUri || scoresByUri.size === 0) {
      return items
    }

    // Find the first depth-1 reply item; everything before it stays in place.
    const firstReplyIdx = items.findIndex(it => 'depth' in it && it.depth === 1)
    if (firstReplyIdx === -1) return items

    const prefix = items.slice(0, firstReplyIdx)
    const opBlocks: Array<{
      uri: string
      origIdx: number
      score: number | null
      items: ThreadItem[]
    }> = []
    const otherBlocks: Array<{
      uri: string
      origIdx: number
      score: number | null
      items: ThreadItem[]
    }> = []
    const suffix: ThreadItem[] = []

    let i = firstReplyIdx
    while (i < items.length) {
      const it = items[i]
      if ('depth' in it && it.depth === 1) {
        const blockItems: ThreadItem[] = [it]
        let j = i + 1
        while (j < items.length) {
          const next = items[j]
          if ('depth' in next && next.depth > 1) {
            blockItems.push(next)
            j++
          } else {
            break
          }
        }
        const uri = it.type === 'threadPost' ? it.uri : ''
        const isOp =
          it.type === 'threadPost' &&
          Boolean(anchorAuthorDid) &&
          it.value.post.author.did === anchorAuthorDid
        const score = uri && scoresByUri.has(uri) ? scoresByUri.get(uri)! : null
        const blk = {
          uri,
          origIdx: opBlocks.length + otherBlocks.length,
          score,
          items: blockItems,
        }
        if (isOp) {
          opBlocks.push(blk)
        } else {
          otherBlocks.push(blk)
        }
        i = j
      } else {
        // Trailing non-reply items (showOtherReplies, etc.)
        suffix.push(...items.slice(i))
        break
      }
    }

    if (otherBlocks.length < 2) return items

    otherBlocks.sort((a, b) => {
      if (a.score !== null && b.score !== null) {
        if (b.score !== a.score) return b.score - a.score
        return a.origIdx - b.origIdx
      }
      if (a.score !== null) return -1
      if (b.score !== null) return 1
      return a.origIdx - b.origIdx
    })

    const out: ThreadItem[] = [...prefix]
    for (const blk of opBlocks) {
      out.push(...blk.items)
    }
    for (const blk of otherBlocks) {
      out.push(...blk.items)
    }
    out.push(...suffix)
    return out
  }, [shouldResort, items, scoresByUri, anchorAuthorDid])

  return {
    items: sortedItems,
    personalizedReplySort: enabled,
    setPersonalizedReplySort: setEnabled,
    showAlignmentDot: showDot,
    setShowAlignmentDot: setShowDot,
    replySortPreset: preset,
    replySortWeights: weights,
    selectReplySortPreset: selectPreset,
    setReplySortWeight: setWeight,
    replySortMetaByUri: metaByUri,
    replySortScoresByUri: scoresByUri,
  }
}

import {useCallback, useEffect, useMemo, useState} from 'react'

import {type ThreadItem} from '#/state/queries/usePostThread/types'
import {usePdsClient, useSession} from '#/state/session'
import {fySortReplies, type ReplySortReplyInput} from './api'

const STORAGE_KEY = 'foryou_reply_sort_enabled'

function readEnabledPref(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(STORAGE_KEY)
      if (v === 'false') return false
      if (v === 'true') return true
    }
  } catch {
    // ignore storage errors
  }
  return true
}

function writeEnabledPref(val: boolean) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, val ? 'true' : 'false')
    }
  } catch {
    // ignore storage errors
  }
}

export function usePersonalizedReplySort(items: ThreadItem[], sort: string) {
  const {hasSession, currentAccount} = useSession()
  const pdsClient = usePdsClient()
  const [enabled, setEnabledState] = useState<boolean>(readEnabledPref)
  const [scoresByUri, setScoresByUri] = useState<Map<string, number> | null>(
    null,
  )

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    writeEnabledPref(next)
  }, [])

  // Only apply personalized sort when signed in, enabled, and using 'top' sort.
  const active = hasSession && enabled && sort === 'top'

  const {anchorUri, anchorAuthorDid, replyInputs, requestKey} = useMemo(() => {
    let aUri = ''
    let aAuthor = ''
    const inputs: ReplySortReplyInput[] = []
    for (const it of items) {
      if (it.type === 'threadPost') {
        if (it.ui.isAnchor || it.depth === 0) {
          aUri = it.uri
          aAuthor = it.value.post.author.did
        } else if (it.depth === 1) {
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
      aUri && inputs.length >= 2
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
    if (!active || !requestKey) {
      setScoresByUri(null)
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
          setScoresByUri(null)
          return
        }
        const map = new Map<string, number>()
        for (const r of res.results) {
          if (r.uri && typeof r.score === 'number') {
            map.set(r.uri, r.score)
          }
        }
        setScoresByUri(map.size > 0 ? map : null)
      })
      .catch(() => {
        clearTimeout(timer)
        if (!cancelled) setScoresByUri(null)
      })

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active, requestKey, pdsClient, anchorUri, anchorAuthorDid, replyInputs])

  const sortedItems = useMemo(() => {
    if (!active || !scoresByUri || scoresByUri.size === 0) {
      return items
    }

    // Find the first depth-1 reply item; everything before it stays in place.
    const firstReplyIdx = items.findIndex(it => 'depth' in it && it.depth === 1)
    if (firstReplyIdx === -1) return items

    const prefix = items.slice(0, firstReplyIdx)
    const blocks: Array<{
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
        const score = uri && scoresByUri.has(uri) ? scoresByUri.get(uri)! : null
        blocks.push({uri, origIdx: blocks.length, score, items: blockItems})
        i = j
      } else {
        // Trailing non-reply items (showOtherReplies, etc.)
        suffix.push(...items.slice(i))
        break
      }
    }

    if (blocks.length < 2) return items

    blocks.sort((a, b) => {
      if (a.score !== null && b.score !== null) {
        if (b.score !== a.score) return b.score - a.score
        return a.origIdx - b.origIdx
      }
      if (a.score !== null) return -1
      if (b.score !== null) return 1
      return a.origIdx - b.origIdx
    })

    const out: ThreadItem[] = [...prefix]
    for (const blk of blocks) {
      out.push(...blk.items)
    }
    out.push(...suffix)
    return out
  }, [active, items, scoresByUri])

  return {
    items: sortedItems,
    personalizedReplySort: enabled,
    setPersonalizedReplySort: setEnabled,
  }
}

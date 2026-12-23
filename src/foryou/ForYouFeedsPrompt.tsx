import {useCallback, useEffect, useState} from 'react'
import {Pressable, View} from 'react-native'

import {
  useOverwriteSavedFeedsMutation,
  usePreferencesQuery,
} from '#/state/queries/preferences'
import {useSession} from '#/state/session'
import {useSetSelectedFeed} from '#/state/shell/selected-feed'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'
import {type app} from '#/lexicons'

const STORAGE_PREFIX = 'foryou_feed_prompt_done:'

export type ForYouFeedOption = {
  id: string
  uri: string
  title: string
  subtitle: string
  defaultSelected: boolean
}

export const FORYOU_FEED_OPTIONS: ForYouFeedOption[] = [
  {
    id: 'for-you',
    uri: 'at://did:plc:3guzzweuqraryl3rdkimjamk/app.bsky.feed.generator/for-you',
    title: 'For You',
    subtitle: 'Personalized feed based on your likes',
    defaultSelected: true,
  },
  {
    id: 'daylight-for-you',
    uri: 'at://did:plc:3guzzweuqraryl3rdkimjamk/app.bsky.feed.generator/daylight-for-you',
    title: '☀️ Daylight For You',
    subtitle: 'No NSFW',
    defaultSelected: false,
  },
  {
    id: 'after-dark-for-you',
    uri: 'at://did:plc:3guzzweuqraryl3rdkimjamk/app.bsky.feed.generator/after-dark-for-you',
    title: '🌙 After Dark',
    subtitle: 'NSFW',
    defaultSelected: false,
  },
  {
    id: 'for-you-rewind',
    uri: 'at://did:plc:3guzzweuqraryl3rdkimjamk/app.bsky.feed.generator/for-you-rewind',
    title: '⏪ Rewind',
    subtitle: 'Revisit posts you saw in For You',
    defaultSelected: false,
  },
]

const FORYOU_FEED_URIS = new Set(FORYOU_FEED_OPTIONS.map(f => f.uri))

function isPromptDone(did: string): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(STORAGE_PREFIX + did) === '1'
    )
  } catch {
    return false
  }
}

function markPromptDone(did: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PREFIX + did, '1')
    }
  } catch {
    // ignore storage errors
  }
}

export function ForYouFeedsPrompt() {
  const t = useTheme()
  const control = Dialog.useDialogControl()
  const {hasSession, currentAccount} = useSession()
  const did = currentAccount?.did || ''
  const {data: preferences} = usePreferencesQuery()
  const {mutateAsync: overwriteSavedFeeds, isPending} =
    useOverwriteSavedFeedsMutation()
  const setSelectedFeed = useSetSelectedFeed()

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    FORYOU_FEED_OPTIONS.filter(f => f.defaultSelected).map(f => f.id),
  )
  const [openedForDid, setOpenedForDid] = useState('')

  useEffect(() => {
    if (!hasSession || !did || !preferences) return
    if (openedForDid === did) return
    if (isPromptDone(did)) return

    const alreadyHasForYouPinned = preferences.savedFeeds.some(
      sf => sf.pinned && FORYOU_FEED_URIS.has(sf.value),
    )
    if (alreadyHasForYouPinned) {
      markPromptDone(did)
      return
    }

    setOpenedForDid(did)
    control.open()
  }, [hasSession, did, preferences, openedForDid, control])

  const toggleFeed = useCallback((id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    )
  }, [])

  const onDismiss = useCallback(() => {
    if (did) markPromptDone(did)
    control.close()
  }, [did, control])

  const onAdd = useCallback(async () => {
    if (!preferences || !did || selectedIds.length === 0) {
      onDismiss()
      return
    }

    const chosen = FORYOU_FEED_OPTIONS.filter(f => selectedIds.includes(f.id))
    const chosenUris = new Set(chosen.map(f => f.uri))
    const existingByUri = new Map(
      preferences.savedFeeds.map(sf => [sf.value, sf]),
    )

    const now = Date.now().toString(36)
    const newPinned: app.bsky.actor.defs.SavedFeed[] = chosen.map((f, idx) => {
      const existing = existingByUri.get(f.uri)
      return {
        id: existing?.id || `fy_${f.id}_${now}_${idx}`,
        type: 'feed',
        value: f.uri,
        pinned: true,
      }
    })

    const remaining = preferences.savedFeeds.filter(
      sf => !chosenUris.has(sf.value),
    )
    const followingIdx = remaining.findIndex(sf => sf.type === 'timeline')
    const insertIdx = followingIdx >= 0 ? followingIdx + 1 : 0
    const nextFeeds = [
      ...remaining.slice(0, insertIdx),
      ...newPinned,
      ...remaining.slice(insertIdx),
    ]

    try {
      await overwriteSavedFeeds(nextFeeds)
      markPromptDone(did)
      setSelectedFeed(`feedgen|${chosen[0].uri}`)
      Toast.show(
        chosen.length === 1
          ? `Pinned ${chosen[0].title}`
          : `Pinned ${chosen.length} For You feeds`,
      )
      control.close()
    } catch (err) {
      Toast.show(
        err instanceof Error ? err.message : 'Could not update pinned feeds',
        {type: 'error'},
      )
    }
  }, [
    preferences,
    did,
    selectedIds,
    onDismiss,
    overwriteSavedFeeds,
    setSelectedFeed,
    control,
  ])

  const primaryLabel =
    selectedIds.length === 1 ? 'Add feed' : `Add ${selectedIds.length} feeds`

  return (
    <Dialog.Outer
      control={control}
      onClose={() => {
        if (did) markPromptDone(did)
      }}>
      <Dialog.Handle />
      <Dialog.Inner label="Try For You feeds" style={{maxWidth: 460}}>
        <View style={[a.gap_md]}>
          <View style={[a.pr_2xl]}>
            <Text style={[a.text_2xl, a.font_bold, t.atoms.text]}>
              Try For You feeds
            </Text>
          </View>

          <Text style={[a.text_md, a.leading_snug, t.atoms.text]}>
            Discover posts picked for you based on your likes. Choose which For
            You feeds to pin after Following:
          </Text>

          <View style={[a.gap_xs]}>
            {FORYOU_FEED_OPTIONS.map(opt => {
              const checked = selectedIds.includes(opt.id)
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{checked}}
                  onPress={() => toggleFeed(opt.id)}
                  style={[
                    a.flex_row,
                    a.align_center,
                    a.justify_between,
                    a.px_md,
                    a.py_sm,
                    a.rounded_md,
                    a.border,
                    checked ? t.atoms.bg_contrast_50 : t.atoms.bg,
                    checked
                      ? {borderColor: t.palette.primary_500}
                      : t.atoms.border_contrast_low,
                  ]}>
                  <View style={[a.flex_1, a.pr_sm]}>
                    <Text style={[a.text_md, a.font_semi_bold, t.atoms.text]}>
                      {opt.title}
                    </Text>
                    <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
                      {opt.subtitle}
                    </Text>
                  </View>
                  <View
                    style={[
                      a.align_center,
                      a.justify_center,
                      a.rounded_xs,
                      a.border,
                      {
                        width: 22,
                        height: 22,
                        backgroundColor: checked
                          ? t.palette.primary_500
                          : 'transparent',
                        borderColor: checked
                          ? t.palette.primary_500
                          : t.palette.contrast_300,
                      },
                    ]}>
                    {checked ? <CheckIcon size="xs" fill="#ffffff" /> : null}
                  </View>
                </Pressable>
              )
            })}
          </View>

          <Text
            style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            Your other feeds will stay as they are. This change syncs with your
            account, and you can unpin or reorder feeds anytime.
          </Text>

          <View style={[a.gap_sm, a.mt_xs]}>
            <Button
              label={primaryLabel}
              size="large"
              variant="solid"
              color="primary"
              style={[a.w_full]}
              disabled={isPending || selectedIds.length === 0}
              onPress={() => void onAdd()}>
              <ButtonText>{isPending ? 'Adding…' : primaryLabel}</ButtonText>
            </Button>

            <Button
              label="No thanks"
              size="large"
              variant="solid"
              color="secondary"
              style={[a.w_full]}
              disabled={isPending}
              onPress={onDismiss}>
              <ButtonText>No thanks</ButtonText>
            </Button>
          </View>
        </View>
        <Dialog.Close />
      </Dialog.Inner>
    </Dialog.Outer>
  )
}

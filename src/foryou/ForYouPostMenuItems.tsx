import {useCallback} from 'react'
import {AtUri} from '@atproto/syntax'
import {useNavigation} from '@react-navigation/native'

import {type NavigationProp} from '#/lib/routes/types'
import {usePdsClient, useSession} from '#/state/session'
import {CircleQuestion_Stroke2_Corner2_Rounded as QuestionIcon} from '#/components/icons/CircleQuestion'
import {Clock_Stroke2_Corner0_Rounded as ClockIcon} from '#/components/icons/Clock'
import {Heart2_Stroke2_Corner0_Rounded as HeartIcon} from '#/components/icons/Heart2'
import {Mute_Stroke2_Corner0_Rounded as MuteIcon} from '#/components/icons/Mute'
import * as Menu from '#/components/Menu'
import * as Toast from '#/components/Toast'
import {AlsoLikedIcon} from './AlsoLikedIcon'
import {fyIgnoreLike, fyMuteAuthor} from './api'

export function ForYouPostMenuItems({
  postUri,
  authorDid,
  authorHandle,
  isAuthor,
  isLiked,
  isReply,
}: {
  postUri: string
  authorDid: string
  authorHandle?: string
  isAuthor: boolean
  isLiked: boolean
  isReply: boolean
}) {
  const {hasSession} = useSession()
  const pdsClient = usePdsClient()
  const navigation = useNavigation<NavigationProp>()

  const getRouteParams = useCallback(() => {
    const urip = new AtUri(postUri)
    const name =
      authorHandle && authorHandle !== 'handle.invalid'
        ? authorHandle
        : authorDid
    return {name, rkey: urip.rkey}
  }, [postUri, authorHandle, authorDid])

  const onAlsoLiked = useCallback(() => {
    navigation.push('PostAlsoLiked', getRouteParams())
  }, [navigation, getRouteParams])

  const onContext = useCallback(() => {
    navigation.push('PostContext', getRouteParams())
  }, [navigation, getRouteParams])

  const onExplain = useCallback(() => {
    navigation.push('PostExplain', getRouteParams())
  }, [navigation, getRouteParams])

  const onMuteInForYou = useCallback(async () => {
    try {
      await fyMuteAuthor(pdsClient, authorDid, true)
      const who = authorHandle ? `@${authorHandle}` : 'this author'
      Toast.show(`Muted ${who} in For You`)
    } catch (err) {
      Toast.show(
        err instanceof Error ? err.message : 'Could not mute author in For You',
        {type: 'error'},
      )
    }
  }, [pdsClient, authorDid, authorHandle])

  const onIgnoreLike = useCallback(async () => {
    try {
      const res = await fyIgnoreLike(pdsClient, postUri)
      Toast.show(
        res.status === 'pending'
          ? 'Will ignore this like in For You once indexed'
          : 'Ignored this like in For You',
      )
    } catch (err) {
      Toast.show(
        err instanceof Error ? err.message : 'Could not ignore like in For You',
        {type: 'error'},
      )
    }
  }, [pdsClient, postUri])

  const showAlsoLiked = !isReply
  const showContext = hasSession && !isReply
  const showExplain = hasSession && !isReply
  const showMute = hasSession && !isAuthor
  const showIgnoreLike = hasSession && isLiked

  if (
    !showAlsoLiked &&
    !showContext &&
    !showExplain &&
    !showMute &&
    !showIgnoreLike
  ) {
    return null
  }

  return (
    <>
      <Menu.Divider />
      <Menu.Group>
        {showAlsoLiked ? (
          <Menu.Item
            testID="postDropdownForYouAlsoLikedBtn"
            label="Also liked"
            onPress={onAlsoLiked}>
            <Menu.ItemText>Also liked</Menu.ItemText>
            <Menu.ItemIcon icon={AlsoLikedIcon} position="right" />
          </Menu.Item>
        ) : null}

        {showContext ? (
          <Menu.Item
            testID="postDropdownForYouContextBtn"
            label="Find context"
            onPress={onContext}>
            <Menu.ItemText>Find context</Menu.ItemText>
            <Menu.ItemIcon icon={ClockIcon} position="right" />
          </Menu.Item>
        ) : null}

        {showExplain ? (
          <Menu.Item
            testID="postDropdownForYouExplainBtn"
            label="Why recommended"
            onPress={onExplain}>
            <Menu.ItemText>Why recommended</Menu.ItemText>
            <Menu.ItemIcon icon={QuestionIcon} position="right" />
          </Menu.Item>
        ) : null}

        {showMute ? (
          <Menu.Item
            testID="postDropdownForYouMuteAuthorBtn"
            label="Mute author in For You"
            onPress={() => void onMuteInForYou()}>
            <Menu.ItemText>Mute author in For You</Menu.ItemText>
            <Menu.ItemIcon icon={MuteIcon} position="right" />
          </Menu.Item>
        ) : null}

        {showIgnoreLike ? (
          <Menu.Item
            testID="postDropdownForYouIgnoreLikeBtn"
            label="Don't use this like in For You"
            onPress={() => void onIgnoreLike()}>
            <Menu.ItemText>Don't use this like in For You</Menu.ItemText>
            <Menu.ItemIcon icon={HeartIcon} position="right" />
          </Menu.Item>
        ) : null}
      </Menu.Group>
    </>
  )
}

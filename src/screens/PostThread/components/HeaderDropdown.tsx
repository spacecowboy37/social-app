import {View} from 'react-native'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans} from '@lingui/react/macro'

import {HITSLOP_10} from '#/lib/constants'
import {type ThreadPreferences} from '#/state/queries/preferences/useThreadPreferences'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonIcon} from '#/components/Button'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import {SettingsSliderVertical_Stroke2_Corner0_Rounded as SettingsSlider} from '#/components/icons/SettingsSlider'
import * as Menu from '#/components/Menu'
import {useAnalytics} from '#/analytics'

function MenuCheckbox({checked}: {checked: boolean}) {
  const t = useTheme()
  return (
    <View
      style={[
        a.justify_center,
        a.align_center,
        a.rounded_xs,
        checked
          ? {borderColor: t.palette.primary_500}
          : t.atoms.border_contrast_high,
        {
          borderWidth: 1,
          height: 20,
          width: 20,
          backgroundColor: checked ? t.palette.primary_500 : 'transparent',
        },
      ]}>
      {checked ? <CheckIcon size="xs" fill="#ffffff" /> : null}
    </View>
  )
}

export function HeaderDropdown({
  sort,
  view,
  setSort,
  setView,
  personalizedReplySort,
  setPersonalizedReplySort,
  onOpenReplySortWeights,
}: Pick<ThreadPreferences, 'sort' | 'setSort' | 'view' | 'setView'> & {
  personalizedReplySort?: boolean
  setPersonalizedReplySort?: (next: boolean) => void
  onOpenReplySortWeights?: () => void
}): React.ReactNode {
  const ax = useAnalytics()
  const {_} = useLingui()
  return (
    <Menu.Root>
      <Menu.Trigger label={_(msg`Thread options`)}>
        {({props: {onPress, ...props}}) => (
          <Button
            label={_(msg`Thread options`)}
            size="small"
            variant="ghost"
            color="secondary"
            shape="round"
            hitSlop={HITSLOP_10}
            onPress={() => {
              ax.metric('thread:click:headerMenuOpen', {})
              onPress()
            }}
            {...props}>
            <ButtonIcon icon={SettingsSlider} size="md" />
          </Button>
        )}
      </Menu.Trigger>
      <Menu.Outer>
        <Menu.LabelText>
          <Trans>Show replies as</Trans>
        </Menu.LabelText>
        <Menu.Group>
          <Menu.Item
            label={_(msg`Linear`)}
            onPress={() => {
              setView('linear')
            }}>
            <Menu.ItemText>
              <Trans>Linear</Trans>
            </Menu.ItemText>
            <Menu.ItemRadio selected={view === 'linear'} />
          </Menu.Item>
          <Menu.Item
            label={_(msg`Threaded`)}
            onPress={() => {
              setView('tree')
            }}>
            <Menu.ItemText>
              <Trans>Threaded</Trans>
            </Menu.ItemText>
            <Menu.ItemRadio selected={view === 'tree'} />
          </Menu.Item>
        </Menu.Group>
        <Menu.Divider />
        <Menu.LabelText>
          <Trans>Reply sorting</Trans>
        </Menu.LabelText>
        <Menu.Group>
          <Menu.Item
            label={_(msg`Top replies first`)}
            onPress={() => {
              setSort('top')
            }}>
            <Menu.ItemText>
              <Trans>Top replies first</Trans>
            </Menu.ItemText>
            <Menu.ItemRadio selected={sort === 'top'} />
          </Menu.Item>
          <Menu.Item
            label={_(msg`Oldest replies first`)}
            onPress={() => {
              setSort('oldest')
            }}>
            <Menu.ItemText>
              <Trans>Oldest replies first</Trans>
            </Menu.ItemText>
            <Menu.ItemRadio selected={sort === 'oldest'} />
          </Menu.Item>
          <Menu.Item
            label={_(msg`Newest replies first`)}
            onPress={() => {
              setSort('newest')
            }}>
            <Menu.ItemText>
              <Trans>Newest replies first</Trans>
            </Menu.ItemText>
            <Menu.ItemRadio selected={sort === 'newest'} />
          </Menu.Item>
        </Menu.Group>
        {setPersonalizedReplySort ? (
          <>
            <Menu.Divider />
            <Menu.LabelText>For You</Menu.LabelText>
            <Menu.Group>
              <Menu.Item
                label="Personalized reply resorting"
                onPress={() => {
                  setPersonalizedReplySort(!personalizedReplySort)
                }}>
                <Menu.ItemText>Personalized reply resorting</Menu.ItemText>
                <MenuCheckbox checked={Boolean(personalizedReplySort)} />
              </Menu.Item>
              {onOpenReplySortWeights ? (
                <Menu.Item
                  label="Customize reply ranking"
                  onPress={onOpenReplySortWeights}>
                  <Menu.ItemText>Customize ranking…</Menu.ItemText>
                </Menu.Item>
              ) : null}
            </Menu.Group>
          </>
        ) : null}
      </Menu.Outer>
    </Menu.Root>
  )
}

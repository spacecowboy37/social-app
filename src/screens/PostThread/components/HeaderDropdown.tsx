import {View} from 'react-native'
import {useLingui} from '@lingui/react/macro'

import {HITSLOP_10} from '#/lib/constants'
import {type ThreadPreferences} from '#/state/queries/preferences/useThreadPreferences'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonIcon} from '#/components/Button'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import {SettingsSliderVertical_Stroke2_Corner0_Rounded as SettingsSlider} from '#/components/icons/SettingsSlider'
import * as InlineMenu from '#/components/InlineMenu'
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
  const {t: l} = useLingui()
  return (
    <InlineMenu.Root>
      <InlineMenu.Trigger label={l`Thread options`}>
        {({props: {onPress, ...props}}) => (
          <Button
            label={l`Thread options`}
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
      </InlineMenu.Trigger>
      <InlineMenu.Outer>
        <InlineMenu.LabelText>{l`Show replies as`}</InlineMenu.LabelText>
        <InlineMenu.Item label={l`Linear`} onPress={() => setView('linear')}>
          <InlineMenu.ItemText>{l`Linear`}</InlineMenu.ItemText>
          <InlineMenu.ItemRadio selected={view === 'linear'} />
        </InlineMenu.Item>
        <InlineMenu.Item label={l`Threaded`} onPress={() => setView('tree')}>
          <InlineMenu.ItemText>{l`Threaded`}</InlineMenu.ItemText>
          <InlineMenu.ItemRadio selected={view === 'tree'} />
        </InlineMenu.Item>
        <InlineMenu.LabelText>{l`Reply sorting`}</InlineMenu.LabelText>
        <InlineMenu.Item
          label={l`Top replies first`}
          onPress={() => setSort('top')}>
          <InlineMenu.ItemText>{l`Top replies first`}</InlineMenu.ItemText>
          <InlineMenu.ItemRadio selected={sort === 'top'} />
        </InlineMenu.Item>
        <InlineMenu.Item
          label={l`Oldest replies first`}
          onPress={() => setSort('oldest')}>
          <InlineMenu.ItemText>{l`Oldest replies first`}</InlineMenu.ItemText>
          <InlineMenu.ItemRadio selected={sort === 'oldest'} />
        </InlineMenu.Item>
        <InlineMenu.Item
          label={l`Newest replies first`}
          onPress={() => setSort('newest')}>
          <InlineMenu.ItemText>{l`Newest replies first`}</InlineMenu.ItemText>
          <InlineMenu.ItemRadio selected={sort === 'newest'} />
        </InlineMenu.Item>
        {setPersonalizedReplySort ? (
          <InlineMenu.LabelText>For You</InlineMenu.LabelText>
        ) : null}
        {setPersonalizedReplySort ? (
          <InlineMenu.Item
            label="Personalized reply resorting"
            onPress={() => {
              setPersonalizedReplySort(!personalizedReplySort)
            }}>
            <InlineMenu.ItemText>
              Personalized reply resorting
            </InlineMenu.ItemText>
            <MenuCheckbox checked={Boolean(personalizedReplySort)} />
          </InlineMenu.Item>
        ) : null}
        {setPersonalizedReplySort && onOpenReplySortWeights ? (
          <InlineMenu.Item
            label="Customize reply ranking"
            onPress={onOpenReplySortWeights}>
            <InlineMenu.ItemText>Customize ranking…</InlineMenu.ItemText>
          </InlineMenu.Item>
        ) : null}
      </InlineMenu.Outer>
    </InlineMenu.Root>
  )
}

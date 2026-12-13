import {Pressable, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {ReplyAlignmentDotGlyph} from './ReplyAlignmentDot'
import {
  REPLY_SORT_FEATURES,
  REPLY_SORT_PRESETS,
  type ReplySortPresetId,
  type ReplySortWeights,
} from './replySortConfig'

const PRESET_KEYS = Object.keys(REPLY_SORT_PRESETS) as Array<
  Exclude<ReplySortPresetId, 'custom'>
>

export function ReplySortWeightsDialog({
  control,
  preset,
  weights,
  showDot,
  onSelectPreset,
  onChangeWeight,
  onToggleShowDot,
}: {
  control: Dialog.DialogControlProps
  preset: ReplySortPresetId
  weights: ReplySortWeights
  showDot: boolean
  onSelectPreset: (next: Exclude<ReplySortPresetId, 'custom'>) => void
  onChangeWeight: (key: string, value: number) => void
  onToggleShowDot: (next: boolean) => void
}) {
  const t = useTheme()
  const titleSuffix =
    preset === 'custom' ? 'Custom' : REPLY_SORT_PRESETS[preset].label

  return (
    <Dialog.Outer control={control}>
      <Dialog.Handle />
      <Dialog.Inner label="Customize reply ranking" style={{maxWidth: 440}}>
        <View style={[a.gap_md]}>
          <View style={[a.pr_2xl]}>
            <Text style={[a.text_xl, a.font_bold, t.atoms.text]}>
              Reply Ranking ({titleSuffix})
            </Text>
          </View>

          {/* Show alignment dot toggle */}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{checked: showDot}}
            onPress={() => onToggleShowDot(!showDot)}
            style={[
              a.flex_row,
              a.align_center,
              a.justify_between,
              a.px_md,
              a.py_sm,
              a.rounded_md,
              a.border,
              t.atoms.border_contrast_low,
              t.atoms.bg_contrast_25,
            ]}>
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              <Text style={[a.text_sm, a.font_semi_bold, t.atoms.text]}>
                Show alignment dot
              </Text>
              <ReplyAlignmentDotGlyph cosine={0.55} height={13} />
            </View>
            <View
              style={[
                a.align_center,
                a.justify_center,
                a.rounded_xs,
                a.border,
                {
                  width: 20,
                  height: 20,
                  backgroundColor: showDot
                    ? t.palette.primary_500
                    : 'transparent',
                  borderColor: showDot
                    ? t.palette.primary_500
                    : t.atoms.border_contrast_high.borderColor,
                },
              ]}>
              {showDot ? <CheckIcon size="xs" fill="#ffffff" /> : null}
            </View>
          </Pressable>

          {/* Preset pills */}
          <View style={[a.gap_xs]}>
            <Text
              style={[
                a.text_xs,
                a.font_semi_bold,
                t.atoms.text_contrast_medium,
              ]}>
              Presets
            </Text>
            <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
              {PRESET_KEYS.map(key => {
                const active = preset === key
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    onPress={() => onSelectPreset(key)}
                    style={[
                      a.px_sm,
                      a.py_xs,
                      a.rounded_full,
                      a.border,
                      active
                        ? {
                            backgroundColor: t.palette.primary_500,
                            borderColor: t.palette.primary_500,
                          }
                        : [t.atoms.bg, t.atoms.border_contrast_low],
                    ]}>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        active ? {color: '#ffffff'} : t.atoms.text,
                      ]}>
                      {REPLY_SORT_PRESETS[key].label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Feature weight sliders */}
          <View style={[a.gap_sm]}>
            <Text
              style={[
                a.text_xs,
                a.font_semi_bold,
                t.atoms.text_contrast_medium,
              ]}>
              Feature weights
            </Text>
            {REPLY_SORT_FEATURES.map(feat => {
              const curVal =
                typeof weights[feat.key] === 'number' ? weights[feat.key] : 0
              return (
                <View key={feat.key} style={[a.gap_2xs]}>
                  <View style={[a.flex_row, a.justify_between, a.align_center]}>
                    <Text style={[a.text_xs, t.atoms.text]}>{feat.label}</Text>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        t.atoms.text_contrast_medium,
                      ]}>
                      {curVal.toFixed(2)}
                    </Text>
                  </View>
                  {IS_WEB ? (
                    <input
                      type="range"
                      min={feat.min}
                      max={feat.max}
                      step={feat.step}
                      value={curVal}
                      onChange={e =>
                        onChangeWeight(feat.key, parseFloat(e.target.value))
                      }
                      style={{
                        width: '100%',
                        height: 16,
                        accentColor: t.palette.primary_500,
                        cursor: 'pointer',
                      }}
                    />
                  ) : null}
                </View>
              )
            })}
          </View>

          <View style={[a.flex_row, a.justify_between, a.gap_sm, a.mt_xs]}>
            <Button
              label="Reset to ListNet"
              size="small"
              variant="solid"
              color="secondary"
              onPress={() => onSelectPreset('listnet')}>
              <ButtonText>Reset</ButtonText>
            </Button>
            <Button
              label="Done"
              size="small"
              variant="solid"
              color="primary"
              onPress={() => control.close()}>
              <ButtonText>Done</ButtonText>
            </Button>
          </View>
        </View>
        <Dialog.Close />
      </Dialog.Inner>
    </Dialog.Outer>
  )
}

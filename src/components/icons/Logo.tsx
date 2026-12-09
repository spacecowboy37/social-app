import {View, type ViewStyle} from 'react-native'

import {Logo} from '#/view/icons/Logo'
import {Logotype} from '#/view/icons/Logotype'
import {type Props, useCommonSVGProps} from './common'

export function Full(
  props: Omit<Props, 'fill' | 'size' | 'height'> & {
    markFill?: Props['fill']
    textFill?: Props['fill']
  },
) {
  const {fill, width, height, style} = useCommonSVGProps(props, '0 0 555 123')
  const w = Number(width) || 120
  const h = Number(height) || Math.round((w * 123) / 555)

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: Math.max(6, Math.round(h * 0.25)),
          height: h,
        },
        style,
      ]}>
      <Logo width={h} />
      <Logotype width={Math.round(w * 0.7)} fill={props.textFill ?? fill} />
    </View>
  )
}

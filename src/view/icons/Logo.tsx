import {forwardRef} from 'react'
import {type TextProps} from 'react-native'
import {type PathProps, type SvgProps} from 'react-native-svg'
import {Image, type ImageStyle} from 'expo-image'

import {flatten} from '#/alf'

type Props = {
  allowVariants?: boolean
  fill?: PathProps['fill']
  style?: TextProps['style']
} & Omit<SvgProps, 'style'>

export const Logo = forwardRef(function LogoImpl(props: Props, ref) {
  const {allowVariants: _allowVariants, fill: _fill, style, ...rest} = props
  const styles = flatten(style)
  // @ts-expect-error it's fiiiiine
  const size = parseInt(rest.width || 32, 10)

  return (
    <Image
      // @ts-expect-error it's fiiiiine
      ref={ref}
      source={require('../../../assets/foryou-logo.png')}
      accessibilityLabel="For You"
      accessibilityHint=""
      accessibilityIgnoresInvertColors
      contentFit="contain"
      style={[{width: size, height: size}, styles as ImageStyle]}
    />
  )
})

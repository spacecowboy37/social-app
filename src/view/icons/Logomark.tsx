import {type PathProps, type SvgProps} from 'react-native-svg'
import {Image} from 'expo-image'

export function Logomark({
  fill: _fill,
  ...rest
}: {fill?: PathProps['fill']} & SvgProps) {
  // @ts-expect-error it's fiiiiine
  const size = parseInt(rest.width || 32, 10)

  return (
    <Image
      source={require('../../../assets/foryou-logo.png')}
      accessibilityLabel="For You"
      accessibilityHint=""
      accessibilityIgnoresInvertColors
      contentFit="contain"
      style={{width: size, height: size}}
    />
  )
}

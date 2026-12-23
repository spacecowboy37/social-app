import {View} from 'react-native'
import {type PathProps, type SvgProps} from 'react-native-svg'

import {Logo} from '#/view/icons/Logo'
import {Logotype} from '#/view/icons/Logotype'
import {useTheme} from '#/alf'

const ratio = 31 / 136

export function LogomarkWithType({
  fill,
  ...rest
}: {fill?: PathProps['fill']} & SvgProps) {
  const t = useTheme()
  const size = parseInt(`${rest.width || 136}`, 10)
  const height = Math.round(size * ratio)

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Math.max(6, Math.round(height * 0.25)),
        height,
      }}>
      <Logo width={height} />
      <Logotype
        width={Math.round(size * 0.7)}
        fill={fill || t.atoms.text.color}
      />
    </View>
  )
}

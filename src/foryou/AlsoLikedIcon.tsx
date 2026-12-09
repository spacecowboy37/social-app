import Svg, {Path} from 'react-native-svg'

import {type Props, useCommonSVGProps} from '#/components/icons/common'

/**
 * Two overlapping hearts icon (💕 style) for the "Also liked" menu action,
 * matching social-app's 24×24 stroke-2 rounded icon set.
 */
export function AlsoLikedIcon(props: Props) {
  const {fill, width, height, style, ...rest} = useCommonSVGProps(props)

  return (
    <Svg
      fill="none"
      {...rest}
      viewBox="0 0 24 24"
      width={width}
      height={height}
      style={[style]}>
      {/* Primary front heart (lower-left) */}
      <Path
        stroke={fill}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.5 19.5S3 15.2 3 10.6c0-2.1 1.6-3.6 3.5-3.6 1.3 0 2.4.7 3 1.8.6-1.1 1.7-1.8 3-1.8 1.9 0 3.5 1.5 3.5 3.6 0 4.6-6.5 8.9-6.5 8.9Z"
      />
      {/* Overlapping secondary heart (upper-right) */}
      <Path
        stroke={fill}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12.5 5.4C13.1 4.5 14 4 15.1 4c1.1 0 2 .6 2.5 1.4.5-.8 1.4-1.4 2.4-1.4 1.6 0 2.8 1.2 2.8 2.9 0 3.2-4.2 6.2-5.1 6.8"
      />
    </Svg>
  )
}

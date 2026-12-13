import {createContext, useContext} from 'react'
import {View} from 'react-native'
import Svg, {Circle, Line, Rect} from 'react-native-svg'

import {IS_WEB} from '#/env'
import {type ReplySortResultItem} from './api'
import {getDisplayCosine} from './replySortConfig'

export type ReplySortDisplayContextValue = {
  showDot: boolean
  metaByUri: Map<string, ReplySortResultItem> | null
  scoresByUri: Map<string, number> | null
}

export const ReplySortDisplayContext =
  createContext<ReplySortDisplayContextValue | null>(null)

function semanticColor(c: number): string {
  if (c >= 0.55) return '#0085ff'
  if (c >= 0.25) return '#3b9eff'
  if (c >= 0.06) return '#7db8f0'
  if (c <= -0.1) return '#e06c75'
  return 'rgba(128, 138, 150, 0.55)'
}

const TRACK_COLOR = 'rgba(128, 138, 150, 0.24)'
const ZERO_X = 3 + (0.5 / 1.3) * 20

/**
 * Design #9: Error-Band Micro-Dot (Point + Spread).
 * - Position along [-0.5, +0.8] track & semantic color encode cosine alignment.
 * - `confidence` in [0, 1] (default 1 = crisp dot only) can later widen a soft
 *   uncertainty band around the dot.
 */
export function ReplyAlignmentDotGlyph({
  cosine,
  confidence = 1,
  height = 14,
}: {
  cosine: number
  confidence?: number
  height?: number
}) {
  const col = semanticColor(cosine)
  const clamped = Math.max(-0.5, Math.min(0.8, cosine))
  const x = 3 + ((clamped + 0.5) / 1.3) * 20
  const conf = Math.max(0, Math.min(1, confidence))
  const halfSpread = (1 - conf) * 6.5
  const x1 = Math.max(2, x - halfSpread)
  const x2 = Math.min(24, x + halfSpread)
  const bandW = Math.max(0, x2 - x1)
  const r = 1.5 + 0.7 * conf
  const width = Math.round(height * 1.85)

  return (
    <Svg width={width} height={height} viewBox="0 0 26 14">
      <Line
        x1={2.5}
        y1={7}
        x2={23.5}
        y2={7}
        stroke={TRACK_COLOR}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Line
        x1={ZERO_X}
        y1={4.5}
        x2={ZERO_X}
        y2={9.5}
        stroke={TRACK_COLOR}
        strokeWidth={1.1}
      />
      {bandW > 1.2 ? (
        <Rect
          x={x1}
          y={4.5}
          width={bandW}
          height={5}
          rx={2.5}
          fill={col}
          opacity={0.28}
        />
      ) : null}
      <Circle cx={x} cy={7} r={r} fill={col} />
    </Svg>
  )
}

export function ReplyAlignmentDot({uri}: {uri?: string}) {
  const ctx = useContext(ReplySortDisplayContext)
  if (!uri || !ctx || !ctx.showDot || !ctx.metaByUri) {
    return null
  }
  const meta = ctx.metaByUri.get(uri)
  const cosine = getDisplayCosine(meta)
  if (cosine === null) {
    return null
  }

  const score = ctx.scoresByUri?.get(uri)
  const cosStr = `${cosine >= 0 ? '+' : ''}${cosine.toFixed(2)}`
  const tooltip =
    score !== undefined
      ? `Cosine alignment: ${cosStr} · Rank score: ${score.toFixed(2)}`
      : `Cosine alignment: ${cosStr}`

  if (IS_WEB) {
    return (
      <span
        title={tooltip}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          marginLeft: 6,
          flexShrink: 0,
          verticalAlign: 'middle',
        }}>
        <ReplyAlignmentDotGlyph cosine={cosine} />
      </span>
    )
  }

  return (
    <View style={{marginLeft: 6, justifyContent: 'center'}}>
      <ReplyAlignmentDotGlyph cosine={cosine} />
    </View>
  )
}

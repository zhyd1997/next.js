import type { ImageProps } from 'next/image'
import LegacyImage from 'next/legacy/image'

export type HeroProps = Pick<ImageProps, 'src' | 'alt'>

export function LegacyOnly() {
  return <LegacyImage src="/legacy.jpg" alt="Legacy" width={100} height={100} priority />
}

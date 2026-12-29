import type React from 'react'
import LegacyImage from 'next/legacy/image'
import Image, { getImageProps } from 'next/image'

function CustomCard(_props: { priority?: boolean }) {
  return null
}

function otherHelper(opts: { priority?: boolean }) {
  return opts
}

export function ShadowedByParam(
  Image: React.ComponentType<{ src: string; priority?: boolean }>
) {
  return <Image src="/shadowed.jpg" priority />
}

export function ShadowedByLocal() {
  const getImageProps = (opts: { priority?: boolean }) => opts
  return getImageProps({ priority: true })
}

export function MixedNegativeAndPositive() {
  otherHelper({ priority: true })
  return (
    (<div>
      <LegacyImage src="/legacy.jpg" alt="Legacy" width={100} height={100} priority />
      <CustomCard priority />
      <Image src="/modern.jpg" alt="Modern" width={100} height={100} preload />
      {JSON.stringify(
        getImageProps({ src: '/real.jpg', alt: 'Real', width: 50, height: 50, preload: true })
      )}
    </div>)
  );
}

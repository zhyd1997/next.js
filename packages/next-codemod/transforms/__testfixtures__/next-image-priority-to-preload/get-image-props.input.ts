import { getImageProps, getImageProps as getProps, type ImageProps } from 'next/image'
import * as NextImage from 'next/image'

export function buildPictureProps(priority: boolean) {
  const desktop = getImageProps({
    src: '/desktop.jpg',
    alt: 'Desktop',
    width: 1200,
    height: 600,
    priority: true,
  })

  const mobile = getProps({
    src: '/mobile.jpg',
    alt: 'Mobile',
    width: 600,
    height: 800,
    priority,
  })

  const namespaceCall = NextImage.getImageProps(
    {
      src: '/ns.jpg',
      alt: 'Namespace',
      fill: true,
      'priority': false,
    } satisfies ImageProps
  )

  return { desktop, mobile, namespaceCall }
}

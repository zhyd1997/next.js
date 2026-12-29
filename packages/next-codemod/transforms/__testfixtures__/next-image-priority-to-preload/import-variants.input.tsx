import NextImg from 'next/image'
import { default as HeroImg } from 'next/image'
import * as NextImageNs from 'next/image'

const CjsImage = require('next/image')
const CjsDefaultImage = require('next/image').default
const { default: DestructuredImg } = require('next/image')

export async function AsyncVariants() {
  const DynamicNs = await import('next/image')
  const { default: AsyncImg } = await import('next/image')

  return (
    <section>
      <NextImg src="/1.jpg" alt="1" width={100} height={100} priority />
      <HeroImg src="/2.jpg" alt="2" width={100} height={100} priority={true} />
      <NextImageNs.default src="/3.jpg" alt="3" width={100} height={100} priority />
      <CjsImage src="/4.jpg" alt="4" width={100} height={100} priority />
      <CjsImage.default src="/5.jpg" alt="5" width={100} height={100} priority />
      <CjsDefaultImage src="/6.jpg" alt="6" width={100} height={100} priority />
      <DestructuredImg src="/7.jpg" alt="7" width={100} height={100} priority />
      <DynamicNs.default src="/8.jpg" alt="8" width={100} height={100} priority />
      <AsyncImg src="/9.jpg" alt="9" width={100} height={100} priority />
    </section>
  )
}

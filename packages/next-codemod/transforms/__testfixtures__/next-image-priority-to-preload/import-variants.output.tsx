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
    (<section>
      <NextImg src="/1.jpg" alt="1" width={100} height={100} preload />
      <HeroImg src="/2.jpg" alt="2" width={100} height={100} preload={true} />
      <NextImageNs.default src="/3.jpg" alt="3" width={100} height={100} preload />
      <CjsImage src="/4.jpg" alt="4" width={100} height={100} preload />
      <CjsImage.default src="/5.jpg" alt="5" width={100} height={100} preload />
      <CjsDefaultImage src="/6.jpg" alt="6" width={100} height={100} preload />
      <DestructuredImg src="/7.jpg" alt="7" width={100} height={100} preload />
      <DynamicNs.default src="/8.jpg" alt="8" width={100} height={100} preload />
      <AsyncImg src="/9.jpg" alt="9" width={100} height={100} preload />
    </section>)
  );
}

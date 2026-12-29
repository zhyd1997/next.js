import dynamic from 'next/dynamic'

const DynamicImage = dynamic(() => import('next/image'))
const DynamicImageThen = dynamic(() =>
  import('next/image').then((mod) => mod.default)
)
const DynamicImageAsync = dynamic(async () => (await import('next/image')).default)
const DynamicOther = dynamic(() => import('./other-component'))

export function DynamicGallery() {
  return (
    <div>
      <DynamicImage src="/a.jpg" alt="A" width={300} height={200} priority />
      <DynamicImageThen src="/b.jpg" alt="B" width={300} height={200} priority={true} />
      <DynamicImageAsync src="/c.jpg" alt="C" width={300} height={200} priority />
      <DynamicOther src="/d.jpg" alt="D" priority />
    </div>
  )
}

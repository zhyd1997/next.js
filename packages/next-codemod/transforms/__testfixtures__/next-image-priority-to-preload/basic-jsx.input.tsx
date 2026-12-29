import Image from 'next/image'

export function Hero({ isHero, ...rest }: { isHero: boolean; className?: string }) {
  return (
    <div>
      <Image src="/hero.jpg" alt="Hero" width={800} height={600} priority />
      <Image src="/banner.jpg" alt="Banner" width={800} height={200} priority={true} />
      <Image src="/thumb.jpg" alt="Thumb" width={100} height={100} priority={false} />
      <Image src="/dynamic.jpg" alt="Dynamic" width={400} height={300} priority={isHero} />
      <Image {...rest} src="/spread.jpg" alt="Spread" fill priority />
      <Image src="/lazy.jpg" alt="Lazy" width={200} height={200} />
    </div>
  )
}

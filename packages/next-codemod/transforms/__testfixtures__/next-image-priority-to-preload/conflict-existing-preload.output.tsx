import Image, { getImageProps } from 'next/image'

export function ConflictCases() {
  const { props } = getImageProps({
    src: '/hero.jpg',
    alt: 'Hero',
    width: 400,
    height: 300,
    preload: true
  })

  return (
    (<div>
      <Image src="/both-1.jpg" alt="Both 1" width={200} height={200} preload />
      <Image src="/both-2.jpg" alt="Both 2" width={200} height={200} preload={false} />
      <img {...props} />
    </div>)
  );
}

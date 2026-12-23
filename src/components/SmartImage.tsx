import { useEffect, useState } from 'react';

interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Uses 120x120 (~3 KB) WebP micro-thumbnail for local /images/catalog/*.jpg files */
  thumb?: boolean;
  priority?: boolean;
  width?: number;
  height?: number;
}

function getWebpSource(src: string, thumb: boolean): string | null {
  if (!src) return null;
  if (thumb) {
    const catalogMatch = /^\/images\/catalog\/([^/]+)\.(jpg|jpeg)$/i.exec(src);
    if (catalogMatch) {
      return `/images/catalog/thumbs/${catalogMatch[1]}.webp`;
    }
  }
  const localMatch = /^(\/images\/(?:catalog|editorial)\/[^/]+)\.(jpg|jpeg)$/i.exec(src);
  if (localMatch) {
    return `${localMatch[1]}.webp`;
  }
  return null;
}

function getInitials(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'WR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function SmartImage({
  src,
  alt,
  className = '',
  thumb = false,
  priority = false,
  width,
  height,
}: SmartImageProps) {
  const cleanSrc = (src ?? '').trim();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [cleanSrc]);

  if (!cleanSrc || failed) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={`flex select-none items-center justify-center bg-honey/35 text-[11px] font-extrabold tracking-tight text-leaf ${className}`}
      >
        {getInitials(alt)}
      </span>
    );
  }

  const webpSrc = getWebpSource(cleanSrc, thumb);

  const imgEl = (
    <img
      src={cleanSrc}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : thumb ? 'low' : 'auto'}
      onError={() => setFailed(true)}
      className={className}
    />
  );

  if (!webpSrc) {
    return imgEl;
  }

  return (
    <picture className="contents">
      <source srcSet={webpSrc} type="image/webp" />
      {imgEl}
    </picture>
  );
}

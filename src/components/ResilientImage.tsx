import { useState } from 'react';
import { Cake } from '@phosphor-icons/react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  width,
  height,
  loading,
  decoding = 'async',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FAF7F2] via-[#F3EDE4] to-[#FBECEF] text-[#61554E] p-6 text-center ${className}`}
      >
        <Cake className="w-7 h-7 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
        {fallbackTitle && (
          <span className="font-display text-sm font-medium text-[#1F1714]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

/**
 * BounceCards — v2 with overlay metadata
 *
 * New prop:
 *   cardData?: Array<{
 *     title?: string;
 *     artist?: string;
 *     tag?: string;
 *     tagColor?: string;   // hex, defaults to #E8B84B
 *     likes?: number;
 *   }>
 *
 * When cardData[i] is provided the card renders:
 *   - Top-left  : tag pill  (matches gallery page style)
 *   - Top-right : ❤ likes badge
 *   - Bottom    : gradient scrim → title + artist
 */
export default function BounceCards({
  className = '',
  images = [],
  cardData = [],
  containerWidth = 400,
  containerHeight = 400,
  animationDelay = 0.5,
  animationStagger = 0.06,
  easeType = 'elastic.out(1, 0.8)',
  transformStyles = [
    'rotate(10deg) translate(-170px)',
    'rotate(5deg) translate(-85px)',
    'rotate(-3deg)',
    'rotate(-10deg) translate(85px)',
    'rotate(2deg) translate(170px)'
  ],
  enableHover = false
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.card',
        { scale: 0 },
        {
          scale: 1,
          stagger: animationStagger,
          ease: easeType,
          delay: animationDelay
        }
      );
    }, containerRef);
    return () => ctx.revert();
  }, [animationStagger, easeType, animationDelay]);

  const getNoRotationTransform = transformStr => {
    if (/rotate\([\s\S]*?\)/.test(transformStr))
      return transformStr.replace(/rotate\([\s\S]*?\)/, 'rotate(0deg)');
    if (transformStr === 'none') return 'rotate(0deg)';
    return `${transformStr} rotate(0deg)`;
  };

  const getPushedTransform = (baseTransform, offsetX) => {
    const translateRegex = /translate\(([-0-9.]+)px\)/;
    const match = baseTransform.match(translateRegex);
    if (match) {
      const newX = parseFloat(match[1]) + offsetX;
      return baseTransform.replace(translateRegex, `translate(${newX}px)`);
    }
    return baseTransform === 'none'
      ? `translate(${offsetX}px)`
      : `${baseTransform} translate(${offsetX}px)`;
  };

  const pushSiblings = hoveredIdx => {
    if (!enableHover || !containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    images.forEach((_, i) => {
      const selector = q(`.card-${i}`);
      gsap.killTweensOf(selector);
      const base = transformStyles[i] || 'none';
      if (i === hoveredIdx) {
        gsap.to(selector, {
          transform: getNoRotationTransform(base),
          duration: 0.4,
          ease: 'back.out(1.4)',
          overwrite: 'auto'
        });
      } else {
        const offsetX = i < hoveredIdx ? -160 : 160;
        const distance = Math.abs(hoveredIdx - i);
        gsap.to(selector, {
          transform: getPushedTransform(base, offsetX),
          duration: 0.4,
          ease: 'back.out(1.4)',
          delay: distance * 0.05,
          overwrite: 'auto'
        });
      }
    });
  };

  const resetSiblings = () => {
    if (!enableHover || !containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    images.forEach((_, i) => {
      const selector = q(`.card-${i}`);
      gsap.killTweensOf(selector);
      gsap.to(selector, {
        transform: transformStyles[i] || 'none',
        duration: 0.4,
        ease: 'back.out(1.4)',
        overwrite: 'auto'
      });
    });
  };

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{ width: containerWidth, height: containerHeight }}
      ref={containerRef}
    >
      {images.map((src, idx) => {
        const data = cardData[idx] || {};
        const tagColor = data.tagColor || '#E8B84B';
        const hasOverlay = data.title || data.artist || data.tag || data.likes != null;

        return (
          <div
            key={idx}
            className={`card card-${idx} absolute w-[200px] aspect-square border-[6px] border-white/90 rounded-[24px] overflow-hidden`}
            style={{
              boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
              transform: transformStyles[idx] || 'none'
            }}
            onMouseEnter={() => pushSiblings(idx)}
            onMouseLeave={resetSiblings}
          >
            {/* ── Image ── */}
            <img
              className="w-full h-full object-cover pointer-events-none select-none"
              src={src}
              alt={data.title || `card-${idx}`}
              loading="lazy"
              decoding="async"
            />

            {/* ── Overlays — only when metadata is present ── */}
            {hasOverlay && (
              <>
                {/* Persistent bottom scrim */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.3) 45%, transparent 72%)'
                  }}
                />

                {/* Top-left: tag pill */}
                {data.tag && (
                  <div
                    className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest leading-none"
                    style={{
                      background: `${tagColor}22`,
                      border: `1px solid ${tagColor}55`,
                      color: tagColor,
                      backdropFilter: 'var(--card-overlay-filter, blur(6px))'
                    }}
                  >
                    {data.tag}
                  </div>
                )}

                {/* Top-right: likes badge */}
                {data.likes != null && (
                  <div
                    className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold"
                    style={{
                      background: 'var(--card-overlay-bg, rgba(0,0,0,0.55))',
                      border: '1px solid rgba(255,255,255,0.12)',
                      backdropFilter: 'var(--card-overlay-filter, blur(6px))'
                    }}
                  >
                    {/* Heart SVG — avoids lucide import dependency */}
                    <svg
                      viewBox="0 0 24 24"
                      className="w-2.5 h-2.5 shrink-0"
                      fill="#f87171"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09A5.99 5.99 0 0 1 16.5 3C19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                    <span className="text-white/80">{data.likes}</span>
                  </div>
                )}

                {/* Bottom: title + artist */}
                {(data.title || data.artist) && (
                  <div className="absolute bottom-0 left-0 right-0 px-3 pt-6 pb-3">
                    {data.title && (
                      <p className="text-[11px] font-black text-white leading-tight truncate tracking-tight">
                        {data.title}
                      </p>
                    )}
                    {data.artist && (
                      <p className="text-[9px] text-white/55 truncate mt-0.5 font-mono">
                        {data.artist}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
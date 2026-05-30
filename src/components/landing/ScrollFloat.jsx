import { useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const ScrollFloat = ({
  children,
  scrollContainerRef,
  containerClassName = '',
  textClassName = '',
  animationDuration = 1,
  ease = 'power3.out',
  scrollStart = 'center bottom+=50%',
  scrollEnd = 'bottom bottom-=40%',
  stagger = 0.03,
  highlightWords = []
}) => {
  const containerRef = useRef(null);

  const splitText = useMemo(() => {
    const text = typeof children === 'string' ? children : '';
    const words = text.split(' ');
    const result = [];
    let charGlobalIdx = 0;

    words.forEach((word, wordIdx) => {
      const cleanWord = word.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").toLowerCase();
      const isHighlighted = highlightWords.some(phrase => 
        phrase.toLowerCase().includes(cleanWord) && cleanWord.length > 0
      );

      word.split('').forEach((char, charIdx) => {
        charGlobalIdx++;
        result.push(
          <span 
            className={`inline-block word ${isHighlighted ? 'text-[#E11D48]' : 'text-white'}`} 
            key={`char-${charGlobalIdx}`}
            style={{ willChange: 'opacity, transform' }}
          >
            {char}
          </span>
        );
      });

      if (wordIdx < words.length - 1) {
        charGlobalIdx++;
        result.push(
          <span className="inline-block word text-white" key={`space-${wordIdx}`}>
            &nbsp;
          </span>
        );
      }
    });

    return result;
  }, [children, highlightWords]);

  useGSAP(
    () => {
      const el = containerRef.current;
      if (!el) return;

      const scroller = scrollContainerRef && scrollContainerRef.current ? scrollContainerRef.current : window;
      const charElements = el.querySelectorAll('.word');

      if (!charElements.length) return;

      const anim = gsap.fromTo(
        charElements,
        {
          willChange: 'opacity, transform',
          opacity: 0,
          yPercent: 120,
          scaleY: 2.3,
          scaleX: 0.7,
          transformOrigin: '50% 0%'
        },
        {
          duration: animationDuration,
          ease: ease,
          opacity: 1,
          yPercent: 0,
          scaleY: 1,
          scaleX: 1,
          stagger: stagger,
          force3D: true,
          scrollTrigger: {
            trigger: el,
            scroller,
            start: scrollStart,
            once: true
          }
        }
      );

      return () => {
        anim.kill();
        if (anim.scrollTrigger) {
          anim.scrollTrigger.kill();
        }
      };
    },
    {
      dependencies: [scrollContainerRef, animationDuration, ease, scrollStart, scrollEnd, stagger, children, highlightWords],
      scope: containerRef
    }
  );

  return (
    <h2 ref={containerRef} className={`my-5 overflow-hidden ${containerClassName}`} style={{ transform: 'translate3d(0,0,0)' }}>
      <span className={`inline-block text-[clamp(1.6rem,4vw,3rem)] leading-[1.5] ${textClassName}`}>{splitText}</span>
    </h2>
  );
};

export default ScrollFloat;

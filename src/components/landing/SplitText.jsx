import { useRef, useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const SplitText = ({
  text = '',
  className = '',
  delay = 50,
  duration = 1.25,
  ease = 'power3.out',
  splitType = 'chars',
  from = { opacity: 0, y: 40 },
  to = { opacity: 1, y: 0 },
  threshold = 0.1,
  rootMargin = '-100px',
  textAlign = 'center',
  tag = 'p',
  onLetterAnimationComplete,
  enableScrollTrigger = true
}) => {
  const ref = useRef(null);
  const animationCompletedRef = useRef(false);
  const onCompleteRef = useRef(onLetterAnimationComplete);

  // Keep callback ref updated
  useEffect(() => {
    onCompleteRef.current = onLetterAnimationComplete;
  }, [onLetterAnimationComplete]);

  useGSAP(
    () => {
      if (!ref.current || !text) return;
      if (animationCompletedRef.current) return;

      const el = ref.current;
      const targets = el.querySelectorAll('.split-char, .split-word, .split-line');

      if (!targets.length) return;

      const animationConfig = {
        ...to,
        duration,
        ease,
        stagger: delay / 1000,
        onComplete: () => {
          animationCompletedRef.current = true;
          onCompleteRef.current?.();
        },
        willChange: 'transform, opacity',
        force3D: true
      };

      if (enableScrollTrigger) {
        const startPct = (1 - threshold) * 100;
        const marginMatch = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin);
        const marginValue = marginMatch ? parseFloat(marginMatch[1]) : 0;
        const marginUnit = marginMatch ? marginMatch[2] || 'px' : 'px';
        const sign =
          marginValue === 0
            ? ''
            : marginValue < 0
              ? `-=${Math.abs(marginValue)}${marginUnit}`
              : `+=${marginValue}${marginUnit}`;
        const start = `top ${startPct}%${sign}`;

        animationConfig.scrollTrigger = {
          trigger: el,
          start,
          once: true,
          fastScrollEnd: true,
          anticipatePin: 0.4
        };
      }

      gsap.fromTo(targets, { ...from }, animationConfig);

      return () => {
        ScrollTrigger.getAll().forEach(st => {
          if (st.trigger === el) st.kill();
        });
      };
    },
    {
      dependencies: [
        text,
        delay,
        duration,
        ease,
        splitType,
        JSON.stringify(from),
        JSON.stringify(to),
        threshold,
        rootMargin,
        enableScrollTrigger
      ],
      scope: ref
    }
  );

  const isGradient = className.includes('text-transparent');
  
  const parentClasses = isGradient
    ? className.split(' ').filter(c => 
        !c.includes('gradient') && 
        !c.includes('from-') && 
        !c.includes('via-') && 
        !c.includes('to-') && 
        !c.includes('clip-') && 
        !c.includes('transparent')
      ).join(' ')
    : className;

  const gradientClasses = isGradient
    ? className.split(' ').filter(c => 
        c.includes('gradient') || 
        c.includes('from-') || 
        c.includes('via-') || 
        c.includes('to-') || 
        c.includes('clip-') || 
        c.includes('transparent')
      ).join(' ')
    : '';

  const renderContent = () => {
    if (splitType.includes('chars')) {
      const words = text.split(' ');
      return words.map((word, wordIdx) => {
        const chars = word.split('').map((char, charIdx) => {
          let charClass = '';
          if (isGradient) {
            if (wordIdx > 0) {
              charClass = gradientClasses;
            } else {
              charClass = 'text-white';
            }
          }
          return (
            <span
              key={charIdx}
              className={`split-char inline-block ${charClass}`}
              style={{ willChange: 'transform, opacity' }}
            >
              {char}
            </span>
          );
        });

        return (
          <span key={wordIdx} className="inline-block whitespace-nowrap">
            {chars}
            {wordIdx < words.length - 1 && <span className="inline-block">&nbsp;</span>}
          </span>
        );
      });
    }

    if (splitType.includes('words')) {
      return text.split(' ').map((word, wordIdx) => {
        let wordClass = '';
        if (isGradient) {
          if (wordIdx > 0) {
            wordClass = gradientClasses;
          } else {
            wordClass = 'text-white';
          }
        }
        return (
          <span
            key={wordIdx}
            className={`split-word inline-block mr-1.5 ${wordClass}`}
            style={{ willChange: 'transform, opacity' }}
          >
            {word}
          </span>
        );
      });
    }

    return text;
  };

  const style = {
    textAlign,
    wordWrap: 'break-word',
    willChange: 'transform, opacity'
  };
  const classes = `split-parent overflow-hidden inline-block whitespace-normal ${parentClasses}`;
  const Tag = tag || 'p';

  return (
    <Tag ref={ref} style={style} className={classes}>
      {renderContent()}
    </Tag>
  );
};

export default SplitText;

import { useEffect, useRef, type RefObject } from 'react';
import type { BeatIndex } from '../state/types';
import { BEATS, revealedAt } from './beats';

interface Options {
  root: RefObject<HTMLElement | null>;
  tail: RefObject<HTMLElement | null>;
  active: boolean;
  /** Tell a whole beat at once, without following the scroll. */
  reduced: boolean;
  onProgress(beat: BeatIndex, revealed: number): void;
  /** The reader has scrolled past the last beat. */
  onPast(): void;
}

/** Reads the page's own scrolling, at most once per frame; it never moves the page. */
export function useStoryProgress({ root, tail, active, reduced, onProgress, onPast }: Options) {
  const calls = useRef({ onProgress, onPast });
  calls.current = { onProgress, onPast };
  useEffect(() => {
    if (!active) return;
    const sections = [...root.current!.querySelectorAll<HTMLElement>('[data-beat]')];
    let frame = 0;
    const read = () => {
      frame = 0;
      const vh = window.innerHeight;
      const boxes = sections.map((s) => s.getBoundingClientRect());
      const beat = Math.max(0, boxes.filter((b) => b.top <= vh * 0.5).length - 1) as BeatIndex;
      const { top, height } = boxes[beat];
      // 0 when the beat's top passes 70% of the screen, 1 when its bottom passes 30%.
      const progress = (0.7 * vh - top) / (height + 0.4 * vh);
      calls.current.onProgress(beat, reduced ? BEATS[beat].to : revealedAt(beat, progress));
    };
    const ask = () => (frame ||= requestAnimationFrame(read));
    read();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && calls.current.onPast(), { rootMargin: '0px 0px -65% 0px' });
    observer.observe(tail.current!);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      observer.disconnect();
    };
  }, [active, reduced, root, tail]);
}

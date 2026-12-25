import { animate, useReducedMotion } from 'framer-motion';
import { useLayoutEffect, useRef } from 'react';
import { duration, ease } from './motion';

export default function AnimatedNumber({ value, format = String }) {
  const ref = useRef(null);
  const previous = useRef(0);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const node = ref.current;
    if (reduced) { node.textContent = format(value); previous.current = value; return undefined; }
    node.textContent = format(previous.current);
    const controls = animate(previous.current, value, {
      duration: duration.chart,
      ease: ease.out,
      onUpdate: (v) => { previous.current = Math.round(v); node.textContent = format(previous.current); },
    });
    return () => controls.stop();
  }, [value, format, reduced]);

  return (<><span aria-hidden="true" ref={ref} /><span className="sr-only">{format(value)}</span></>);
}

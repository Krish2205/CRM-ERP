export const ease = { out: [0.22, 1, 0.36, 1], in: [0.55, 0, 1, 0.45], inOut: [0.65, 0, 0.35, 1] };
export const duration = { instant: 0.12, fast: 0.15, base: 0.18, slow: 0.2, chart: 0.2 };
export const spring = {
  snappy: { type: 'tween', duration: duration.fast, ease: ease.out },
  panel: { type: 'tween', duration: duration.slow, ease: ease.out },
};
const exit = { duration: duration.fast, ease: ease.in };
const enter = { duration: duration.base, ease: ease.out };

export const page = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: enter } };
export const scrim = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.fast } },
  exit: { opacity: 0, pointerEvents: 'none', transition: exit },
};
export const dialog = {
  hidden: { opacity: 0, y: 8, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: enter },
  exit: { opacity: 0, y: 4, scale: 0.99, transition: exit },
};
export const drawer = (side = 'right') => {
  const axis = side === 'left' || side === 'right' ? 'x' : 'y';
  const off = side === 'left' || side === 'top' ? '-100%' : '100%';
  return {
    hidden: { [axis]: off },
    visible: { [axis]: 0, transition: spring.panel },
    exit: { [axis]: off, transition: exit },
  };
};
export const toast = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: enter },
  exit: { opacity: 0, x: 16, transition: exit },
};
export const treeChildren = {
  hidden: { opacity: 0, y: -4 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.fast, ease: ease.out } },
};

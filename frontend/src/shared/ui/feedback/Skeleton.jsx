export default function Skeleton({ className = '', ...props }) {
  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden rounded-chip bg-slate-200/70 after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-white/70 after:to-transparent ${className}`}
      {...props}
    />
  );
}

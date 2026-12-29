export default function Skeleton({ className = '', ...props }) {
  return (
    <div
      aria-hidden="true"
      className={`ui-skeleton relative overflow-hidden rounded-control ${className}`}
      {...props}
    />
  );
}

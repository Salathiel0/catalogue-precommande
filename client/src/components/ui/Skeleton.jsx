export default function Skeleton({ w = '100%', h = 16, r, className = '', style }) {
  return <div className={`skeleton ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden />;
}

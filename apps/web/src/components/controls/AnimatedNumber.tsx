/**
 * A number that rolls in when it changes (Update 3). The real value is in the
 * page at once (screen readers and tests read it straight away); only its
 * entrance is animated. Reduced motion: it fades.
 */
export function AnimatedNumber({
  value,
  format = (n: number) => String(n),
  className = '',
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const text = format(value);
  return (
    <span className={`anim-number ${className}`}>
      <span key={text}>{text}</span>
    </span>
  );
}

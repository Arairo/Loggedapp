/** The logo: the built half of a box is solid, the planned half is still dashed. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="8 8 48 48" fill="none" stroke="var(--color-mat)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M13.5 13V43a7.5 7.5 0 0 0 7.5 7.5H51" />
      <path opacity=".6" d="M28 13.500h6.500M44 13.500a6.500 6.500 0 0 1 6.500 6.500M50.500 31v5.500" />
    </svg>
  );
}

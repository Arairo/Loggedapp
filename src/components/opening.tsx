/** The logo draws itself over the home page while that loads behind it. Under a second, and taps go straight through it. */
export function Opening() {
  return (
    <div className="opening" aria-hidden="true">
      <svg viewBox="8 8 48 48" fill="none" stroke="var(--color-mat)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" className="size-24">
        <path className="opening-solid" pathLength="1" d="M13.5 13V43a7.5 7.5 0 0 0 7.5 7.5H51" />
        <path className="opening-planned" d="M28 13.500h6.500M44 13.500a6.500 6.500 0 0 1 6.500 6.500M50.500 31v5.500" />
      </svg>
      <span className="opening-name head text-[2rem]">Logged</span>
    </div>
  );
}

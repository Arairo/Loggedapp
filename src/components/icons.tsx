const paths = {
  back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6L6 18", down: "M6 9l6 6 6-6", right: "M9 5l7 7-7 7",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.500 6.500 0 0 1 13 0zM20 20l-4.300-4.300",
  person: "M16 8.500a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4.500 20c1-3.700 4-5.200 7.500-5.200s6.500 1.500 7.500 5.200",
  camera: "M4 8.500A1.500 1.500 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM15.500 13a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z",
  pictures: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 8.500h.01",
  lock: "M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3",
  home: "M4 4h9v9H4zM17 4h3v5h-3zM17 13h3v7h-3zM4 17h9v3H4z", theme: "", list: "M4 6h16M4 12h16M4 18h16", panel: "M5.500 5h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9.500 5v14",
  add: "M12 8v8M8 12h8M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0z",
  video: "M5 6.500h9a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 16V8A1.500 1.500 0 0 1 5 6.500zM15.500 10.500l5-3v9l-5-3z",
  play: "M7 5l12 7-12 7z",
  more: "M6 12h.01M12 12h.01M18 12h.01", check: "M5 12.500l4.500 4.500L19 7.500",
};
export function Icon({ name, size = 24, width = 2, className = "" }: { name: keyof typeof paths; size?: number; width?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`flex-none ${className}`}>
      {name === "theme" ? <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></> : <path d={paths[name]} />}
    </svg>
  );
}

/** Dashed while planned. Turns solid and draws its tick when done. */
export function Tick({ done }: { done: boolean }) {
  return (
    <span className="tick" data-done={done} aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-on)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path pathLength="1" d={paths.check} /></svg>
    </span>
  );
}

/** Half built, half planned. The solid half draws itself once when the page opens. */
export function Drawing() {
  return (
    <svg viewBox="0 0 372 236" fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" role="img" aria-label="Drawing of a rover. One half is solid because it is built, the other is dashed because it is still planned." className="w-full">
      <g className="draw" stroke="var(--color-ink)"><path pathLength="1" d="M196 104H44a8 8 0 0 0-8 8v38a8 8 0 0 0 8 8h152" /><path pathLength="1" d="M196 74H58l-8 8h146" /><path pathLength="1" d="M78 82v22M160 82v22" /><path pathLength="1" d="M66 190l46-32 46 32" /><circle pathLength="1" cx="66" cy="190" r="34" /><circle pathLength="1" cx="66" cy="190" r="12" /><circle pathLength="1" cx="158" cy="190" r="34" /><circle pathLength="1" cx="158" cy="190" r="12" /></g>
      <g stroke="var(--color-dash)" strokeDasharray="8 9"><path d="M200 104h116a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H200" /><path d="M200 74h52v8h-52" /><path d="M288 104V46" /><path d="M266 14h50v32h-50z" /><circle cx="299" cy="30" r="8" /><circle cx="258" cy="190" r="34" /><circle cx="258" cy="190" r="12" /><path d="M158 190l66-32 34 32" /></g>
    </svg>
  );
}

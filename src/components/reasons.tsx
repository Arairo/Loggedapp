/** The words under a choice: why, and what else you thought about. In the log and on a shared page. */
export function Reasons({ why, other }: { why?: string; other?: string }) {
  return (
    <>
      {why && <p className="mt-1 max-w-[65ch] whitespace-pre-wrap break-words"><b>Why:</b> {why}</p>}
      {other && <p className="mt-1 max-w-[65ch] whitespace-pre-wrap break-words text-soft"><b>Also thought about:</b> {other}</p>}
    </>
  );
}

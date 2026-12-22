"use client";
export function PrintButton() {
  return <button className="btn text-ink print:hidden" onClick={() => window.print()}>Print or save as PDF</button>;
}

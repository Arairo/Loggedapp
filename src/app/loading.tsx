// Shown at once while a page loads, so a tap always gets an answer.
export default function Loading() {
  return (
    <main className="page pt-7" aria-busy="true">
      <p className="small" role="status">Opening</p>
      <div className="mt-6 aspect-[4/3] max-w-xl rounded-photo bg-[#eef2f0]" />
    </main>
  );
}

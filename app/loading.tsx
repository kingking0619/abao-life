import BottomNav from "@/components/BottomNav";

export default function Loading() {
  return (
    <main className="min-h-screen bg-[#fffaf2] p-5 pb-28">
      <div className="mx-auto max-w-md" role="status" aria-live="polite">
        <p className="mb-4 text-sm text-stone-500">載入中…</p>
        <div className="space-y-4 animate-pulse" aria-hidden="true">
          <div className="h-12 rounded-2xl bg-white"/>
          <div className="h-32 rounded-3xl bg-white"/>
          <div className="h-24 rounded-3xl bg-white"/>
        </div>
      </div>
      <BottomNav/>
    </main>
  );
}

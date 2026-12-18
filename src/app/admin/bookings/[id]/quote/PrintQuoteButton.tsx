'use client'

export default function PrintQuoteButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-amber-300 transition-colors cursor-pointer"
    >
      Print / Save PDF
    </button>
  )
}

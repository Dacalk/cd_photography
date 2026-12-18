export default function StudioLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center gap-5 px-4"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Charitha Dissanayaka Photography"
        className="h-11 sm:h-12 w-auto object-contain opacity-90"
      />
      <div className="studio-loader" />
    </div>
  )
}

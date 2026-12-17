export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-cyan-50/50 via-zinc-50 to-zinc-100/80">
      <div className="bg-gradient-to-br from-cyan-700 via-cyan-600 to-teal-500">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className="h-3 w-36 animate-pulse rounded bg-white/25" />
              <div className="mt-2 h-8 w-40 animate-pulse rounded-lg bg-white/30" />
              <div className="mt-2 h-4 w-72 animate-pulse rounded bg-white/20" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 animate-pulse rounded-xl bg-white/20" />
              <div className="h-9 w-32 animate-pulse rounded-xl bg-white/20" />
              <div className="h-10 w-40 animate-pulse rounded-xl bg-white/40" />
            </div>
          </div>
          <div className="mt-6 h-[72px] animate-pulse rounded-2xl bg-white/10 ring-1 ring-white/20" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
          ))}
        </div>
        <div className="h-14 animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
        <div className="h-11 w-full max-w-xl animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
        <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-white">
          <div className="h-16 animate-pulse border-b border-zinc-100" />
          {[...Array(8)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-zinc-50 px-6 py-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-cyan-50" />
              <div className="h-4 flex-1 animate-pulse rounded bg-zinc-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

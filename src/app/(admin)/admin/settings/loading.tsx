export default function Loading() {
  return (
    <div className="min-h-full bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80">
      <div className="bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-7 sm:px-6 lg:px-8">
          <div className="h-12 w-12 animate-pulse rounded-2xl bg-white/20" />
          <div className="space-y-2">
            <div className="h-3 w-28 animate-pulse rounded bg-white/25" />
            <div className="h-8 w-64 animate-pulse rounded-lg bg-white/30" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-white/20" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex gap-1 overflow-hidden rounded-2xl border border-zinc-200/70 bg-white p-1">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-9 w-40 shrink-0 animate-pulse rounded-xl bg-zinc-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="h-96 animate-pulse rounded-2xl border border-zinc-200/70 bg-white lg:col-span-3" />
          <div className="h-96 animate-pulse rounded-2xl border border-zinc-200/70 bg-white lg:col-span-2" />
        </div>
      </div>
    </div>
  )
}

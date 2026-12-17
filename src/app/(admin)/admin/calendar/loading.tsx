export default function Loading() {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4 animate-pulse">
      <div className="h-7 w-56 bg-zinc-200 rounded-lg" />
      <div className="h-4 w-80 bg-zinc-100 rounded" />
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 bg-zinc-100 rounded-xl" />
        ))}
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-16 bg-zinc-100 rounded-2xl" />
      ))}
    </div>
  )
}

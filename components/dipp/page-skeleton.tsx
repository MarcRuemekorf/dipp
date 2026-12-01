export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex animate-pulse flex-col gap-8">
      <div className="h-8 w-56 rounded-inner bg-surface-soft" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-56 rounded-panel bg-surface" />
        ))}
      </div>
    </div>
  );
}

export default function MarketsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div>
          <div className="skeleton h-8 w-32 rounded" />
          <div className="skeleton h-4 w-56 mt-2 rounded" />
        </div>
        <div className="text-right">
          <div className="skeleton h-4 w-24 mb-1 rounded" />
          <div className="skeleton h-8 w-32 rounded" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cockpit-card">
          <div className="skeleton h-6 w-48 mb-4 rounded" />
          <div className="skeleton h-64 w-full rounded" />
        </div>
        <div className="cockpit-card">
          <div className="skeleton h-6 w-40 mb-4 rounded" />
          <div className="skeleton h-64 w-full rounded" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cockpit-card">
          <div className="skeleton h-6 w-40 mb-4 rounded" />
          <div className="skeleton h-48 w-full rounded" />
        </div>
        <div className="cockpit-card">
          <div className="skeleton h-6 w-40 mb-4 rounded" />
          <div className="skeleton h-48 w-full rounded" />
        </div>
      </div>
    </div>
  );
}

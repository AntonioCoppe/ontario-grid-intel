export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div>
          <div className="skeleton h-8 w-64 rounded" />
          <div className="skeleton h-4 w-48 mt-2 rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="skeleton w-2 h-2 rounded-full" />
          <div className="skeleton h-4 w-20 rounded" />
        </div>
      </div>

      {/* KPI Grid Skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="cockpit-card">
            <div className="skeleton h-4 w-24 mb-3 rounded" />
            <div className="skeleton h-10 w-20 mb-2 rounded" />
            <div className="skeleton h-1 w-full rounded" />
          </div>
        ))}
      </div>

      {/* Main Visualization Skeleton */}
      <div className="cockpit-card">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="skeleton h-48 rounded" />
          <div className="skeleton h-48 rounded" />
          <div className="skeleton h-48 rounded" />
        </div>
      </div>

      {/* Two Column Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cockpit-card">
          <div className="skeleton h-6 w-32 mb-4 rounded" />
          <div className="skeleton h-64 w-full rounded" />
        </div>
        <div className="cockpit-card">
          <div className="skeleton h-6 w-32 mb-4 rounded" />
          <div className="skeleton h-64 w-full rounded" />
        </div>
      </div>

      {/* Full Width Chart Skeleton */}
      <div className="cockpit-card">
        <div className="skeleton h-6 w-40 mb-4 rounded" />
        <div className="skeleton h-80 w-full rounded" />
      </div>
    </div>
  );
}

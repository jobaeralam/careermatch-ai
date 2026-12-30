export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-xl bg-slate-200 dark:bg-navy-800" />
          <div className="h-3.5 w-96 max-w-full rounded-lg bg-slate-200/70 dark:bg-navy-800/70" />
        </div>
        <div className="h-9 w-44 rounded-xl bg-brand-600/30" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900"
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-20 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900"
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-64 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900 lg:col-span-7" />
        <div className="h-64 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900 lg:col-span-5" />
      </div>
    </div>
  );
}

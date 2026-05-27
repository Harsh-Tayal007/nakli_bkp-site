/**
 * ProfileSkeleton.jsx
 * Skeleton loading state for the Reddit-style two-column profile page.
 */

export function ProfileSkeleton() {
  return (
    <div className="animate-pulse">
      {/* Cover banner */}
      <div className="h-48 md:h-56 bg-zinc-800/60 rounded-b-xl mb-0" />

      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <div className="flex flex-col md:flex-row gap-6 pt-0">

          {/* LEFT — main content */}
          <div className="flex-1 min-w-0 space-y-4 -mt-8 md:-mt-10">
            {/* Avatar + name row */}
            <div className="flex items-end gap-4">
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-zinc-700 border-4 border-zinc-950 shrink-0" />
              <div className="pb-2 space-y-2">
                <div className="h-5 bg-zinc-700 rounded w-36" />
                <div className="h-3.5 bg-zinc-800 rounded w-24" />
              </div>
            </div>

            {/* Bio */}
            <div className="space-y-2">
              <div className="h-3 bg-zinc-800 rounded w-full" />
              <div className="h-3 bg-zinc-800 rounded w-3/4" />
            </div>

            {/* Tabs */}
            <div className="flex gap-4 border-b border-zinc-800 pb-0">
              {["Posts", "Comments", "Saved"].map((t) => (
                <div key={t} className="h-8 w-16 bg-zinc-800 rounded" />
              ))}
            </div>

            {/* Feed cards */}
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5 space-y-3">
                  <div className="h-3 bg-zinc-800 rounded w-1/4" />
                  <div className="h-4 bg-zinc-700 rounded w-3/4" />
                  <div className="h-3 bg-zinc-800 rounded w-full" />
                  <div className="h-3 bg-zinc-800 rounded w-2/3" />
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — sidebar */}
          <div className="w-full md:w-72 shrink-0 space-y-4 md:mt-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5 space-y-4">
              <div className="h-4 bg-zinc-700 rounded w-1/2" />
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-1">
                    <div className="h-5 bg-zinc-700 rounded w-12" />
                    <div className="h-3 bg-zinc-800 rounded w-16" />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5 space-y-3">
              <div className="h-4 bg-zinc-700 rounded w-1/3" />
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-3 bg-zinc-800 rounded" />
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default ProfileSkeleton;

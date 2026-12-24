import { useState, useEffect, useCallback } from "react";

function formatCountdown(seconds) {
  if (!seconds || seconds <= 0) return "Ended";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  return `${h}h ${m}m`;
}

export default function LeaderboardSection({ refreshSignal = 0 }) {
  const [scope, setScope] = useState("monthly"); // 'monthly' | 'all_time' | 'previous'
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [data, setData] = useState(null);

  // Privacy deletion request drawer
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [privacyHandle, setPrivacyHandle] = useState("");
  const [privacyNotes, setPrivacyNotes] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState("");

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedPeriod) params.set("period", selectedPeriod);
      params.set("page", String(page));
      params.set("limit", "12");

      const res = await fetch(`/api/scoop-racer/leaderboard.php?${params.toString()}`, {
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("Non-JSON response");
      }
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to load leaderboard");
      }
      setData(json);
      if (!selectedPeriod && json.competitionPeriod) {
        setSelectedPeriod(json.competitionPeriod);
      }
      setApiUnavailable(false);
    } catch {
      setApiUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod, page]);

  useEffect(() => {
    fetchLeaderboard();
    const timer = window.setInterval(fetchLeaderboard, 45000);
    return () => window.clearInterval(timer);
  }, [fetchLeaderboard, refreshSignal]);

  const handlePrivacySubmit = async (e) => {
    e.preventDefault();
    setPrivacyStatus("Submitting request...");
    try {
      const res = await fetch("/api/scoop-racer/privacy-request.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          instagramUsername: privacyHandle,
          notes: privacyNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setPrivacyStatus(json.error || "Could not submit removal request.");
        return;
      }
      setPrivacyStatus(json.message);
      setPrivacyHandle("");
      setPrivacyNotes("");
      fetchLeaderboard();
    } catch {
      setPrivacyStatus("Privacy request endpoint unavailable outside Hostinger PHP environment.");
    }
  };

  const rows =
    scope === "monthly"
      ? data?.monthly || []
      : scope === "all_time"
      ? data?.allTime || []
      : data?.previousWinners || [];

  return (
    <section id="leaderboard" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F4F7F4]/70 border-y border-[#E1E9E2]">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="badge-emerald mb-3">Hostinger Verified Rankings</div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight">
              Live Competition Leaderboard
            </h2>
            <p className="text-sm sm:text-base text-[#435149] mt-2 max-w-2xl">
              Scores are validated server-side from deterministic run logs and persisted on Hostinger MySQL. Ties break automatically in favor of the earlier timestamp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchLeaderboard}
              className="btn-secondary text-xs py-2 px-4 cursor-pointer"
            >
              Refresh Scores
            </button>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(!showPrivacyModal)}
              className="text-xs font-semibold text-[#68766E] hover:text-[#16804A] underline px-2 cursor-pointer"
            >
              Remove My Data
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Current Champion
            </span>
            <div className="text-lg font-extrabold text-[#18372A] truncate">
              {data?.currentChampion ? data.currentChampion.displayName : "No Champion Yet"}
            </div>
            <div className="text-xs font-semibold text-[#16804A]">
              {data?.currentChampion ? `${data.currentChampion.score} pts` : "Be the first on the board"}
            </div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Registered Racers
            </span>
            <div className="text-2xl font-extrabold text-[#18372A] tabular-nums">
              {data?.stats?.totalRegisteredPlayers ?? 0}
            </div>
            <div className="text-xs text-[#68766E]">Active players</div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Time Left ({data?.competitionPeriod || "This Month"})
            </span>
            <div className="text-2xl font-extrabold text-[#18372A] tabular-nums">
              {formatCountdown(data?.stats?.timeRemainingSeconds)}
            </div>
            <div className="text-xs text-[#68766E]">Monthly reset cycle</div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Last Synced
            </span>
            <div className="text-sm font-bold text-[#18372A]">
              {data?.stats?.lastUpdated
                ? new Date(data.stats.lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : "Awaiting API"}
            </div>
            <div className="text-xs text-[#68766E]">Handles masked by default</div>
          </div>
        </div>

        {/* Privacy Data Removal Request Panel */}
        {showPrivacyModal && (
          <form
            onSubmit={handlePrivacySubmit}
            className="mb-8 bg-white border border-[#C4DFC9] rounded-2xl p-5 sm:p-6 shadow-xs"
          >
            <h3 className="text-base font-bold text-[#18372A] mb-1">
              Request Removal of Your Player Data
            </h3>
            <p className="text-xs text-[#435149] mb-4">
              Enter your registered Instagram handle to hide leaderboard entries immediately and queue deletion from our records.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <input
                type="text"
                required
                value={privacyHandle}
                onChange={(e) => setPrivacyHandle(e.target.value)}
                placeholder="@yourusername"
                className="px-3 py-2 rounded-xl border border-[#C4DFC9] text-sm"
              />
              <input
                type="text"
                value={privacyNotes}
                onChange={(e) => setPrivacyNotes(e.target.value)}
                placeholder="Optional note"
                className="px-3 py-2 rounded-xl border border-[#E1E9E2] text-sm"
              />
              <button type="submit" className="btn-primary text-xs py-2.5 px-4 cursor-pointer">
                Submit Removal Request
              </button>
            </div>
            {privacyStatus && <p className="text-xs font-medium text-[#16804A]">{privacyStatus}</p>}
          </form>
        )}

        {/* Leaderboard Tabs + Period Filter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E1E9E2] rounded-3xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[#E1E9E2] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "monthly", label: "Monthly Rankings" },
                  { id: "all_time", label: "All-Time Best" },
                  { id: "previous", label: "Previous Winners" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setScope(tab.id);
                      setPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      scope === tab.id
                        ? "bg-[#18372A] text-white"
                        : "bg-[#F4F7F4] text-[#435149] hover:text-[#18372A]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {scope === "monthly" && data?.availablePeriods?.length > 0 && (
                <select
                  aria-label="Competition Period"
                  value={selectedPeriod || data.competitionPeriod}
                  onChange={(e) => {
                    setSelectedPeriod(e.target.value);
                    setPage(1);
                  }}
                  className="text-xs font-semibold border border-[#E1E9E2] rounded-lg px-2.5 py-1.5 bg-white text-[#18372A]"
                >
                  {data.availablePeriods.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {apiUnavailable ? (
              <div className="p-8 text-center">
                <p className="text-sm font-bold text-[#18372A] mb-1">
                  Live Leaderboard Endpoint Waiting for Hostinger PHP + MySQL
                </p>
                <p className="text-xs text-[#68766E] max-w-md mx-auto">
                  This interface connects directly to <code className="text-[#16804A]">/api/scoop-racer/leaderboard.php</code>. Once database credentials are configured on Hostinger, verified scores appear here in real time.
                </p>
              </div>
            ) : loading ? (
              <div className="p-8 text-center text-sm text-[#68766E]">Loading verified rankings...</div>
            ) : rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#68766E]">
                No verified runs recorded for this selection yet. Register above and set the benchmark!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F4F7F4] text-[11px] uppercase tracking-wider text-[#68766E] border-b border-[#E1E9E2]">
                      <th className="py-3 px-4 font-bold">Rank</th>
                      <th className="py-3 px-4 font-bold">Racer</th>
                      <th className="py-3 px-4 font-bold">Score</th>
                      <th className="py-3 px-4 font-bold hidden sm:table-cell">Scoops</th>
                      <th className="py-3 px-4 font-bold hidden sm:table-cell">
                        {scope === "previous" ? "Month" : "Date"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((entry) => {
                      const isTop3 = scope !== "previous" && entry.rank <= 3;
                      const badge =
                        entry.rank === 1
                          ? "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]"
                          : entry.rank === 2
                          ? "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]"
                          : entry.rank === 3
                          ? "bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]"
                          : "";
                      return (
                        <tr
                          key={`${scope}-${entry.entryId}`}
                          className={`border-b border-[#E1E9E2]/60 last:border-b-0 ${
                            isTop3 ? "bg-[#F4F7F4]/40" : ""
                          }`}
                        >
                          <td className="py-3.5 px-4 font-extrabold text-[#18372A]">
                            {scope === "previous" ? (
                              <span className="badge-emerald text-[10px]">Champion</span>
                            ) : isTop3 ? (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${badge}`}>
                                #{entry.rank}
                              </span>
                            ) : (
                              `#${entry.rank}`
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#18372A]">{entry.displayName}</td>
                          <td className="py-3.5 px-4 font-extrabold text-[#16804A] tabular-nums">
                            {entry.score}
                          </td>
                          <td className="py-3.5 px-4 text-[#435149] hidden sm:table-cell tabular-nums">
                            {entry.iceCreamsCollected}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#68766E] hidden sm:table-cell">
                            {scope === "previous"
                              ? entry.competitionPeriod
                              : new Date(entry.achievedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {scope === "monthly" && (data?.totalRankedInPeriod || 0) > 12 && (
              <div className="px-5 py-3 border-t border-[#E1E9E2] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-semibold text-[#68766E]">Page {page}</span>
                <button
                  type="button"
                  disabled={page * 12 >= (data?.totalRankedInPeriod || 0)}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {/* Recent High Scores Sidebar */}
          <aside className="lg:col-span-4 bg-white border border-[#E1E9E2] rounded-3xl p-5 sm:p-6 shadow-xs">
            <h3 className="text-base font-extrabold text-[#18372A] mb-1">Recent Verified Runs</h3>
            <p className="text-xs text-[#68766E] mb-4">Latest server-validated submissions</p>
            {data?.recentHighScores?.length > 0 ? (
              <ul className="space-y-3">
                {data.recentHighScores.map((r) => (
                  <li
                    key={`recent-${r.entryId}`}
                    className="flex items-center justify-between py-2 border-b border-[#E1E9E2]/60 last:border-b-0 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#18372A] block">{r.displayName}</span>
                      <span className="text-[#68766E]">
                        {r.iceCreamsCollected} scoops &bull; {new Date(r.achievedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <span className="font-extrabold text-[#16804A] text-sm tabular-nums">{r.score}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#68766E]">
                Verified runs will populate here automatically as players complete 60-second races.
              </p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}

import { useState, useEffect, useCallback } from "react";
import { scoopRacerApiUrl, parseScoopRacerResponse } from "../../utils/scoopRacerApi";
import { resolveCampaignDeadlineInfo } from "../../utils/scoopRacerCampaign";

function formatCountdown(seconds) {
  if (!seconds || seconds <= 0) return "Ended";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  return `${h}h ${m}m`;
}

function getRankStyle(rank, isPrevious) {
  if (isPrevious) return "bg-[#E8F3EB] text-[#16804A] border-[#C4DFC9]";
  if (rank === 1) return "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]";
  if (rank === 2) return "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]";
  if (rank === 3) return "bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]";
  return "bg-[#F4F7F4] text-[#435149] border-[#E1E9E2]";
}

export default function LeaderboardSection({ refreshSignal = 0, onCampaignLoaded }) {
  const [scope, setScope] = useState("monthly"); // 'monthly' | 'all_time' | 'previous'
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [data, setData] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Player data removal request drawer (request-only; admin verification required for deletion)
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

      const res = await fetch(scoopRacerApiUrl(`leaderboard.php?${params.toString()}`), {
        headers: { Accept: "application/json" },
      });
      const { payload: json } = await parseScoopRacerResponse(res);
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to load leaderboard");
      }
      setData(json);
      if (json.campaign) {
        onCampaignLoaded?.(json.campaign);
      }
      if (!selectedPeriod && json.competitionPeriod) {
        setSelectedPeriod(json.competitionPeriod);
      }
      setApiUnavailable(false);
    } catch {
      setApiUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod, page, onCampaignLoaded]);

  useEffect(() => {
    fetchLeaderboard();
    const timer = window.setInterval(fetchLeaderboard, 45000);
    const clock = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(clock);
    };
  }, [fetchLeaderboard, refreshSignal]);

  const handlePrivacySubmit = async (e) => {
    e.preventDefault();
    setPrivacyStatus("Sending request to administrator...");
    try {
      const res = await fetch(scoopRacerApiUrl("privacy-request.php"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          instagramUsername: privacyHandle,
          notes: privacyNotes,
        }),
      });
      const { payload: json } = await parseScoopRacerResponse(res);
      if (!res.ok || !json.ok) {
        setPrivacyStatus(json.error || "Could not submit removal request.");
        return;
      }
      setPrivacyStatus(json.message);
      setPrivacyHandle("");
      setPrivacyNotes("");
    } catch (err) {
      setPrivacyStatus(err?.message || "Privacy request endpoint unavailable.");
    }
  };

  const rows =
    scope === "monthly"
      ? data?.monthly || []
      : scope === "all_time"
      ? data?.allTime || []
      : data?.previousWinners || [];

  const deadlineInfo = resolveCampaignDeadlineInfo(data?.campaign, nowMs);
  const effectiveTimeLeft = deadlineInfo.isEnded
    ? 0
    : typeof data?.stats?.timeRemainingSeconds === "number"
    ? Math.min(data.stats.timeRemainingSeconds, deadlineInfo.secondsRemaining)
    : deadlineInfo.secondsRemaining;

  return (
    <section
      id="leaderboard"
      className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F4F7F4]/70 border-y border-[#E1E9E2]"
    >
      <div className="max-w-7xl mx-auto">
        {deadlineInfo.isEnded && (
          <div
            data-testid="leaderboard-ended-banner"
            className="mb-6 bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div>
              <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider bg-amber-200 text-amber-900 px-2.5 py-0.5 rounded-full mb-1">
                Event Ended · Read-Only Leaderboard
              </span>
              <p className="text-xs sm:text-sm font-semibold">
                The Scoop Racer campaign closed on {deadlineInfo.endFormatted}. New game runs and score submissions are disabled; final verified standings remain preserved below.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-8 sm:mb-10">
          <div>
            <div className="badge-emerald mb-3">Hostinger Verified Rankings</div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#18372A] tracking-tight">
              Live Competition Leaderboard
            </h2>
            <p className="text-xs sm:text-base text-[#435149] mt-2 max-w-2xl">
              Scores are validated server-side from deterministic run logs and persisted on Hostinger MySQL. Ties break automatically in favor of the earlier timestamp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchLeaderboard}
              className="btn-secondary text-xs py-2.5 px-4 cursor-pointer"
            >
              Refresh Scores
            </button>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(!showPrivacyModal)}
              className="min-h-[44px] inline-flex items-center text-xs font-semibold text-[#68766E] hover:text-[#16804A] underline px-2 cursor-pointer touch-manipulation"
            >
              Remove My Data
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Current Champion
            </span>
            <div className="text-base sm:text-lg font-extrabold text-[#18372A] truncate">
              {data?.currentChampion ? data.currentChampion.displayName : "No Champion Yet"}
            </div>
            <div className="text-xs font-semibold text-[#16804A]">
              {data?.currentChampion ? `${data.currentChampion.score} pts` : "Be first on board"}
            </div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              Registered Racers
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-[#18372A] tabular-nums">
              {data?.stats?.totalRegisteredPlayers ?? 0}
            </div>
            <div className="text-xs text-[#68766E]">Active players</div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
              {deadlineInfo.isEnded ? "Campaign Status" : `Time Left (${data?.competitionPeriod || "Current"})`}
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-[#18372A] tabular-nums">
              {deadlineInfo.isEnded ? "Ended" : formatCountdown(effectiveTimeLeft)}
            </div>
            <div className="text-xs text-[#68766E]">
              {deadlineInfo.isEnded
                ? `Closed ${deadlineInfo.endFormatted}`
                : `Closes ${deadlineInfo.endFormatted}`}
            </div>
          </div>

          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-4 sm:p-5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#68766E] block mb-1">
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

        {/* Privacy Data Removal Request Panel (Admin Approval Required) */}
        {showPrivacyModal && (
          <form
            onSubmit={handlePrivacySubmit}
            className="mb-6 bg-white border border-[#C4DFC9] rounded-2xl p-4 sm:p-6 shadow-xs"
          >
            <h3 className="text-base font-bold text-[#18372A] mb-1">
              Request Removal of Your Player Data
            </h3>
            <p className="text-xs text-[#435149] mb-4">
              Submit your registered Instagram handle to send a removal request to the ANSTAT administrator. Your leaderboard score stays active until the administrator verifies ownership and approves removal.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <input
                type="text"
                required
                value={privacyHandle}
                onChange={(e) => setPrivacyHandle(e.target.value)}
                placeholder="@yourusername"
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#C4DFC9] text-base sm:text-sm"
              />
              <input
                type="text"
                value={privacyNotes}
                onChange={(e) => setPrivacyNotes(e.target.value)}
                placeholder="Verification details / reason (optional)"
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E1E9E2] text-base sm:text-sm"
              />
              <button type="submit" className="btn-primary text-xs py-2.5 px-4 cursor-pointer">
                Send Removal Request
              </button>
            </div>
            {privacyStatus && <p className="text-xs font-medium text-[#16804A]">{privacyStatus}</p>}
          </form>
        )}

        {/* Leaderboard Main Board + Recent High Scores */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E1E9E2] rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E1E9E2] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto pb-1 sm:pb-0 w-full sm:w-auto">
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
                    className={`min-h-[40px] whitespace-nowrap flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer touch-manipulation ${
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
                  className="min-h-[40px] text-xs font-semibold border border-[#E1E9E2] rounded-lg px-2.5 py-1.5 bg-white text-[#18372A]"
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
              <div className="p-6 sm:p-8 text-center">
                <p className="text-sm font-bold text-[#18372A] mb-1">
                  Live Leaderboard Endpoint Waiting for Hostinger PHP + MySQL
                </p>
                <p className="text-xs text-[#68766E] max-w-md mx-auto">
                  Connects directly to <code className="text-[#16804A]">/api/scoop-racer/leaderboard.php</code> once Hostinger database credentials are configured.
                </p>
              </div>
            ) : loading ? (
              <div className="p-8 text-center text-sm text-[#68766E]">Loading verified rankings...</div>
            ) : rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#68766E]">
                No verified runs recorded for this selection yet. Register above and set the benchmark!
              </div>
            ) : (
              <>
                {/* Mobile-First Ranking Cards (< md) */}
                <div className="md:hidden divide-y divide-[#E1E9E2]/70" data-testid="mobile-leaderboard-cards">
                  {rows.map((entry) => {
                    const isPrevious = scope === "previous";
                    const isTop3 = !isPrevious && entry.rank <= 3;
                    return (
                      <div
                        key={`mob-${scope}-${entry.entryId}`}
                        className={`p-4 flex items-center justify-between gap-3 ${
                          entry.rank === 1 && !isPrevious
                            ? "bg-[#FEF9E7]/60"
                            : isTop3
                            ? "bg-[#F4F7F4]/60"
                            : "bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`inline-flex items-center justify-center min-w-[44px] h-[36px] px-2.5 rounded-xl text-xs font-extrabold border flex-shrink-0 ${getRankStyle(
                              entry.rank,
                              isPrevious
                            )}`}
                          >
                            {isPrevious ? entry.competitionPeriod : `#${entry.rank}`}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#18372A] truncate">
                              {entry.displayName}
                            </div>
                            <div className="text-[11px] text-[#68766E]">
                              {entry.iceCreamsCollected} scoops &bull;{" "}
                              {new Date(entry.achievedAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-base font-extrabold text-[#16804A] tabular-nums block">
                            {entry.score}
                          </span>
                          <span className="text-[10px] font-semibold uppercase text-[#68766E]">pts</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F4F7F4] text-[11px] uppercase tracking-wider text-[#68766E] border-b border-[#E1E9E2]">
                        <th className="py-3 px-4 font-bold">Rank</th>
                        <th className="py-3 px-4 font-bold">Racer</th>
                        <th className="py-3 px-4 font-bold">Score</th>
                        <th className="py-3 px-4 font-bold">Scoops</th>
                        <th className="py-3 px-4 font-bold">
                          {scope === "previous" ? "Month" : "Date"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((entry) => {
                        const isPrevious = scope === "previous";
                        const isTop3 = !isPrevious && entry.rank <= 3;
                        return (
                          <tr
                            key={`desk-${scope}-${entry.entryId}`}
                            className={`border-b border-[#E1E9E2]/60 last:border-b-0 ${
                              isTop3 ? "bg-[#F4F7F4]/40" : ""
                            }`}
                          >
                            <td className="py-3.5 px-4 font-extrabold text-[#18372A]">
                              {isPrevious ? (
                                <span className="badge-emerald text-[10px]">Champion</span>
                              ) : isTop3 ? (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${getRankStyle(
                                    entry.rank,
                                    false
                                  )}`}
                                >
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
                            <td className="py-3.5 px-4 text-[#435149] tabular-nums">
                              {entry.iceCreamsCollected}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#68766E]">
                              {isPrevious
                                ? entry.competitionPeriod
                                : new Date(entry.achievedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {scope === "monthly" && (data?.totalRankedInPeriod || 0) > 12 && (
              <div className="px-4 sm:px-5 py-3 border-t border-[#E1E9E2] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary py-2 px-4 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-semibold text-[#68766E]">Page {page}</span>
                <button
                  type="button"
                  disabled={page * 12 >= (data?.totalRankedInPeriod || 0)}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-2 px-4 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {/* Recent High Scores Sidebar */}
          <aside className="lg:col-span-4 bg-white border border-[#E1E9E2] rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
            <h3 className="text-base font-extrabold text-[#18372A] mb-1">Recent Verified Runs</h3>
            <p className="text-xs text-[#68766E] mb-4">Latest server-validated submissions</p>
            {data?.recentHighScores?.length > 0 ? (
              <ul className="space-y-3">
                {data.recentHighScores.map((r) => (
                  <li
                    key={`recent-${r.entryId}`}
                    className="flex items-center justify-between py-2 border-b border-[#E1E9E2]/60 last:border-b-0 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <span className="font-bold text-[#18372A] block truncate">{r.displayName}</span>
                      <span className="text-[#68766E]">
                        {r.iceCreamsCollected} scoops &bull; {new Date(r.achievedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <span className="font-extrabold text-[#16804A] text-sm tabular-nums flex-shrink-0">{r.score}</span>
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

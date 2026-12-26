import { useState, useEffect, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { scoopRacerApiUrl, parseScoopRacerResponse } from "../utils/scoopRacerApi";
import { resolveCampaignDeadlineInfo } from "../utils/scoopRacerCampaign";

export default function ScoopRacerAdmin() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [staffUser, setStaffUser] = useState(null);

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [period, setPeriod] = useState("");
  const [periods, setPeriods] = useState([]);
  const [winners, setWinners] = useState([]);
  const [campaign, setCampaign] = useState(null);
  const [suspiciousLogs, setSuspiciousLogs] = useState([]);
  const [dataRequests, setDataRequests] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");

  const loadDashboard = useCallback(
    async (requestedPeriod = period) => {
      const q = requestedPeriod ? `?period=${encodeURIComponent(requestedPeriod)}` : "";
      const res = await fetch(scoopRacerApiUrl(`admin-winners.php${q}`), {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const { payload: json } = await parseScoopRacerResponse(res);
      if (json.ok) {
        setPeriod(json.period);
        setPeriods(json.availablePeriods || []);
        setWinners(json.winners || []);
        setCampaign(json.campaign || null);
        setSuspiciousLogs(json.suspiciousLogs || []);
        setDataRequests(json.dataRequests || []);
      }
    },
    [period]
  );

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(scoopRacerApiUrl("admin-auth.php"), {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        const { payload: json } = await parseScoopRacerResponse(res);
        if (json.ok && json.authenticated) {
          setAuthenticated(true);
          setCsrfToken(json.csrfToken || "");
          setStaffUser(json.staff || null);
          await loadDashboard("");
        }
      } catch {
        // Not running against PHP backend
      } finally {
        setCheckingSession(false);
      }
    })();
  }, [loadDashboard]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch(scoopRacerApiUrl("admin-auth.php"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "login", username, password }),
      });
      const { payload: json } = await parseScoopRacerResponse(res);
      if (!res.ok || !json.ok) {
        setLoginError(json.error || "Authentication failed.");
        setLoggingIn(false);
        return;
      }
      setAuthenticated(true);
      setCsrfToken(json.csrfToken || "");
      setStaffUser(json.staff || null);
      setPassword("");
      await loadDashboard("");
    } catch {
      setLoginError("Staff auth API (/api/scoop-racer/admin-auth.php) requires live Hostinger PHP + MySQL.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch(scoopRacerApiUrl("admin-auth.php"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    setAuthenticated(false);
    setCsrfToken("");
    setStaffUser(null);
  };

  const handleWinnerUpdate = async (entryId, updates) => {
    setStatusMsg("Saving winner status...");
    const res = await fetch(scoopRacerApiUrl("admin-winners.php"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        action: "update_redemption",
        leaderboardEntryId: entryId,
        ...updates,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setStatusMsg(`Updated entry #${entryId}.`);
      loadDashboard(period);
    } else {
      setStatusMsg(json.error || "Update failed.");
    }
  };

  const handleCampaignSave = async (e) => {
    e.preventDefault();
    if (!campaign) return;
    setStatusMsg("Saving campaign config...");
    const res = await fetch(scoopRacerApiUrl("admin-winners.php"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        action: "update_campaign",
        campaignStatus: campaign.campaign_status,
        attemptLimit: campaign.attempt_limit,
        prizeDescription: campaign.prize_description,
        deliveryEligibility: campaign.delivery_eligibility,
        endDate: campaign.end_date,
      }),
    });
    const json = await res.json();
    setStatusMsg(json.ok ? "Campaign configuration saved." : json.error || "Failed to save.");
  };

  const handleDataRequestDecision = async (requestId, decision, handleLabel) => {
    if (
      decision === "approve_hard_delete" &&
      !window.confirm(`Permanently delete @${handleLabel} and all of their runs/leaderboard scores?`)
    ) {
      return;
    }
    setStatusMsg(`Processing @${handleLabel}...`);
    const res = await fetch(scoopRacerApiUrl("admin-winners.php"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        action: "process_data_request",
        requestId,
        decision,
      }),
    });
    const { payload: json } = await parseScoopRacerResponse(res);
    setStatusMsg(json.ok ? json.message : json.error || "Action failed.");
    if (json.ok) {
      loadDashboard(period);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F4] text-[#435149] px-4 sm:px-6 lg:px-8 py-12">
      <Helmet>
        <title>Scoop Racer Staff Winner Console | ANSTAT</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-[#E1E9E2]">
          <div>
            <span className="badge-emerald text-[10px] mb-1">Staff Only · Internal Operations</span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18372A]">
              ANSTAT × SCOOPFUL Winner &amp; Campaign Console
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/scoop-racer" className="btn-secondary text-xs py-2 px-4">
              Public Game Page →
            </Link>
            {authenticated && (
              <button type="button" onClick={handleLogout} className="btn-outline text-xs py-2 px-4 cursor-pointer">
                Sign Out ({staffUser?.username})
              </button>
            )}
          </div>
        </div>

        {checkingSession ? (
          <div className="bg-white border border-[#E1E9E2] rounded-2xl p-8 text-center text-sm">
            Verifying staff session...
          </div>
        ) : !authenticated ? (
          <form
            onSubmit={handleLogin}
            className="max-w-md mx-auto bg-white border border-[#E1E9E2] rounded-3xl p-7 shadow-sm mt-8"
          >
            <h2 className="text-xl font-extrabold text-[#18372A] mb-2">Staff Authentication</h2>
            <p className="text-xs text-[#68766E] mb-5">
              Restricted to authorized ANSTAT &amp; Scoopful staff accounts provisioned in <code className="text-[#16804A]">sr_staff_users</code>.
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#18372A] mb-1">Staff Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C4DFC9] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#18372A] mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C4DFC9] text-sm"
                />
              </div>
              {loginError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {loginError}
                </div>
              )}
              <button type="submit" disabled={loggingIn} className="btn-primary w-full py-3 text-sm cursor-pointer">
                {loggingIn ? "Signing In..." : "Sign In"}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-8">
            {statusMsg && (
              <div className="bg-[#E8F3EB] border border-[#C4DFC9] text-[#18372A] px-4 py-2.5 rounded-xl text-xs font-semibold">
                {statusMsg}
              </div>
            )}

            {/* Eligible Winners & Fulfilment Table */}
            <section className="bg-white border border-[#E1E9E2] rounded-3xl overflow-hidden shadow-xs">
              <div className="p-5 border-b border-[#E1E9E2] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#18372A]">
                    Eligible Winners &amp; Consent Audit ({period})
                  </h2>
                  <p className="text-xs text-[#68766E]">
                    Full Instagram handles and explicit contact consent records for prize outreach.
                  </p>
                </div>

                <select
                  value={period}
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    loadDashboard(e.target.value);
                  }}
                  className="text-xs font-bold border border-[#E1E9E2] rounded-lg px-3 py-2 bg-white text-[#18372A]"
                >
                  {periods.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F4F7F4] border-b border-[#E1E9E2] text-[#68766E] uppercase">
                      <th className="py-3 px-3">Rank</th>
                      <th className="py-3 px-3">Instagram Handle</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-3">Consent</th>
                      <th className="py-3 px-3">Winner Status</th>
                      <th className="py-3 px-3">Contact</th>
                      <th className="py-3 px-3">Redemption</th>
                      <th className="py-3 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {winners.map((w) => (
                      <tr key={w.leaderboardEntryId} className="border-b border-[#E1E9E2]/60">
                        <td className="py-3 px-3 font-extrabold">#{w.rank}</td>
                        <td className="py-3 px-3 font-bold text-[#18372A]">
                          {w.instagramUsername}
                          <div className="text-[10px] text-[#68766E] font-normal">
                            Public: {w.publicDisplayUsername}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-extrabold text-[#16804A]">{w.score}</td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-[#16804A]">
                            {w.contactConsent ? "Prize DM OK" : "No"}
                          </span>
                          <div className="text-[10px] text-[#68766E]">
                            {w.consentVersion} · Promo: {w.promoOptIn ? "Yes" : "No"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            defaultValue={w.winnerStatus}
                            id={`ws-${w.leaderboardEntryId}`}
                            className="border border-[#E1E9E2] rounded px-2 py-1 bg-white"
                          >
                            <option value="eligible">eligible</option>
                            <option value="confirmed">confirmed</option>
                            <option value="disqualified">disqualified</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            defaultValue={w.contactStatus}
                            id={`cs-${w.leaderboardEntryId}`}
                            className="border border-[#E1E9E2] rounded px-2 py-1 bg-white"
                          >
                            <option value="pending">pending</option>
                            <option value="contacted">contacted</option>
                            <option value="responded">responded</option>
                            <option value="unreachable">unreachable</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            defaultValue={w.redemptionStatus}
                            id={`rs-${w.leaderboardEntryId}`}
                            className="border border-[#E1E9E2] rounded px-2 py-1 bg-white"
                          >
                            <option value="unclaimed">unclaimed</option>
                            <option value="scheduled">scheduled</option>
                            <option value="redeemed">redeemed</option>
                            <option value="expired">expired</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              handleWinnerUpdate(w.leaderboardEntryId, {
                                winnerStatus: document.getElementById(`ws-${w.leaderboardEntryId}`).value,
                                contactStatus: document.getElementById(`cs-${w.leaderboardEntryId}`).value,
                                redemptionStatus: document.getElementById(`rs-${w.leaderboardEntryId}`).value,
                                internalNotes: w.internalNotes || "",
                              })
                            }
                            className="btn-primary py-1.5 px-3 text-[11px] cursor-pointer"
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Campaign Settings & Suspicious / Privacy Queues */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {campaign && (() => {
                const adminDeadline = resolveCampaignDeadlineInfo(campaign);
                const statusBadgeLabel =
                  adminDeadline.effectiveStatus === "ended"
                    ? "Ended"
                    : adminDeadline.effectiveStatus === "paused"
                    ? "Paused"
                    : "Active";
                const statusBadgeClasses =
                  adminDeadline.effectiveStatus === "ended"
                    ? "bg-amber-100 text-amber-900 border-amber-300"
                    : adminDeadline.effectiveStatus === "paused"
                    ? "bg-slate-100 text-slate-800 border-slate-300"
                    : "bg-[#E8F3EB] text-[#16804A] border-[#C4DFC9]";
                return (
                  <form
                    onSubmit={handleCampaignSave}
                    className="bg-white border border-[#E1E9E2] rounded-3xl p-6 space-y-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-extrabold text-[#18372A]">Campaign Configuration</h2>
                      <span
                        data-testid="admin-campaign-status"
                        className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-extrabold uppercase ${statusBadgeClasses}`}
                      >
                        {statusBadgeLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="font-bold block mb-1">Configured Status</label>
                        <select
                          value={campaign.campaign_status}
                          onChange={(e) => setCampaign({ ...campaign, campaign_status: e.target.value })}
                          className="w-full border border-[#E1E9E2] rounded-lg px-2.5 py-2"
                        >
                          <option value="active">active</option>
                          <option value="paused">paused</option>
                          <option value="ended">ended</option>
                        </select>
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Daily Run Limit</label>
                        <input
                          type="number"
                          value={campaign.attempt_limit}
                          onChange={(e) => setCampaign({ ...campaign, attempt_limit: Number(e.target.value) })}
                          className="w-full border border-[#E1E9E2] rounded-lg px-2.5 py-2"
                        />
                      </div>
                    </div>
                    <div className="text-xs">
                      <label className="font-bold block mb-1">
                        End Date (Asia/Kolkata IST YYYY-MM-DD HH:MM:SS)
                      </label>
                      <input
                        type="text"
                        value={campaign.end_date}
                        onChange={(e) => setCampaign({ ...campaign, end_date: e.target.value })}
                        className="w-full border border-[#E1E9E2] rounded-lg px-2.5 py-2"
                      />
                      <p className="text-[11px] text-[#68766E] mt-1">
                        Cutoff ({adminDeadline.timezone}): <code className="text-[#18372A]">{adminDeadline.endIso}</code>
                      </p>
                    </div>
                    <div className="text-xs">
                      <label className="font-bold block mb-1">Prize Description</label>
                      <textarea
                        rows={2}
                        value={campaign.prize_description}
                        onChange={(e) => setCampaign({ ...campaign, prize_description: e.target.value })}
                        className="w-full border border-[#E1E9E2] rounded-lg px-2.5 py-2"
                      />
                    </div>
                    <div className="text-xs">
                      <label className="font-bold block mb-1">Delivery Eligibility</label>
                      <textarea
                        rows={2}
                        value={campaign.delivery_eligibility}
                        onChange={(e) => setCampaign({ ...campaign, delivery_eligibility: e.target.value })}
                        className="w-full border border-[#E1E9E2] rounded-lg px-2.5 py-2"
                      />
                    </div>
                    <button type="submit" className="btn-primary py-2.5 px-5 text-xs cursor-pointer">
                      Update Campaign Settings
                    </button>
                  </form>
                );
              })()}

              <div className="bg-white border border-[#E1E9E2] rounded-3xl p-6 shadow-xs space-y-5">
                <div>
                  <h2 className="text-base font-extrabold text-[#18372A] mb-2">
                    Suspicious Submission Logs ({suspiciousLogs.length})
                  </h2>
                  <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                    {suspiciousLogs.map((log) => (
                      <div key={log.id} className="p-2.5 rounded-lg bg-[#F4F7F4] border border-[#E1E9E2]">
                        <span className="font-bold text-[#18372A]">{log.event_type}</span>: {log.reason}
                        <div className="text-[10px] text-[#68766E]">{log.created_at}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-extrabold text-[#18372A] mb-1">
                    Player Data Removal Queue ({dataRequests.length})
                  </h2>
                  <p className="text-[11px] text-[#68766E] mb-2">
                    {staffUser?.role === "admin"
                      ? "Only administrator role can approve deletion, hide players, or restore active status."
                      : "Read-only queue (Administrator role required to approve removals)."}
                  </p>
                  <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
                    {dataRequests.map((dr) => (
                      <div key={dr.id} className="p-3 rounded-xl bg-[#F4F7F4] border border-[#E1E9E2] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="text-[#18372A]">@{dr.instagram_username}</strong>{" "}
                            <span className="text-[#68766E]">
                              · {dr.status} ({dr.requested_at})
                            </span>
                          </div>
                          {staffUser?.role === "admin" && (
                            <div className="flex flex-wrap gap-1.5">
                              {dr.status === "open" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDataRequestDecision(dr.id, "approve_hard_delete", dr.instagram_username)}
                                    className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] cursor-pointer"
                                  >
                                    Delete Player
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDataRequestDecision(dr.id, "approve_deactivate", dr.instagram_username)}
                                    className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                                  >
                                    Hide Only
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDataRequestDecision(dr.id, "reject", dr.instagram_username)}
                                    className="px-2.5 py-1 rounded bg-white border border-[#C4DFC9] text-[#18372A] font-semibold text-[11px] cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDataRequestDecision(dr.id, "restore_active", dr.instagram_username)}
                                className="px-2.5 py-1 rounded bg-[#16804A] hover:bg-[#12693C] text-white font-bold text-[11px] cursor-pointer"
                              >
                                Restore Active
                              </button>
                            </div>
                          )}
                        </div>
                        {dr.notes && <p className="text-[11px] text-[#435149] italic">&ldquo;{dr.notes}&rdquo;</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

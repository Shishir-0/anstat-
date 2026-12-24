import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ROUND_DURATION_SEC,
  INITIAL_LIVES,
} from "../../game/scoopRacer/simulation";
import { ScoopRacerSoundEngine } from "../../game/scoopRacer/soundEngine";
import { trackScoopRacerEvent } from "../../utils/analytics";

const INSTAGRAM_REGEX = /^[a-z0-9._]{2,30}$/;

function normalizeInstagramHandle(raw) {
  let cleaned = (raw || "").trim();
  if (cleaned.startsWith("@")) cleaned = cleaned.slice(1);
  cleaned = cleaned.toLowerCase();
  if (!INSTAGRAM_REGEX.test(cleaned)) return null;
  if (cleaned.startsWith(".") || cleaned.endsWith(".") || cleaned.includes("..")) return null;
  if (cleaned.startsWith("http") || cleaned.includes("instagram.com")) return null;
  return cleaned;
}

export default function ScoopRacerCanvas({ onScoreSubmitted, onScrollToLeaderboard }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const soundRef = useRef(null);
  const touchStartRef = useRef(null);
  const activeRunRef = useRef(null);

  // Game UI state machine covering all 10 required states:
  // 'loading' | 'webgl_unsupported' | 'welcome' | 'registration' | 'countdown' | 'playing' | 'paused' | 'final_score'
  const [phase, setPhase] = useState("loading");
  const [countdownVal, setCountdownVal] = useState(3);
  const [hud, setHud] = useState({
    score: 0,
    lives: INITIAL_LIVES,
    streak: 0,
    multiplierLabel: "1x",
    iceCreamsCollected: 0,
    timeRemaining: ROUND_DURATION_SEC,
    progressPct: 0,
  });

  // Player registration state
  const [instagramInput, setInstagramInput] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [publicOptIn, setPublicOptIn] = useState(false);
  const [promoOptIn, setPromoOptIn] = useState(false);
  const [regError, setRegError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [playerInfo, setPlayerInfo] = useState(null);

  // Audio controls
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);

  // Round completion & verification state
  const [roundSummary, setRoundSummary] = useState(null);
  const [submitState, setSubmitState] = useState("idle"); // 'idle' | 'verifying' | 'verified' | 'rejected' | 'offline'
  const [verifyMessage, setVerifyMessage] = useState("");

  const handleRoundEnd = useCallback(
    async (summary) => {
      setRoundSummary(summary);
      setPhase("final_score");

      const run = activeRunRef.current;
      if (!run || !run.runId || !run.runToken) {
        setSubmitState("offline");
        setVerifyMessage("Practice run completed locally. Live leaderboard recording requires an active server session.");
        return;
      }

      setSubmitState("verifying");
      setVerifyMessage("Verifying run replay and score with Hostinger server...");

      try {
        const res = await fetch("/api/scoop-racer/submit.php", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            runId: run.runId,
            runToken: run.runToken,
            submittedScore: summary.submittedScore,
            durationSeconds: summary.durationSeconds,
            inputEvents: summary.inputEvents,
          }),
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("Non-JSON response from submission server.");
        }
        const payload = await res.json();
        if (!res.ok || !payload.ok) {
          setSubmitState("rejected");
          setVerifyMessage(payload.error || "Score verification rejected.");
          return;
        }

        setSubmitState("verified");
        setVerifyMessage(
          payload.monthlyRank
            ? `Verified on Hostinger DB! Current Monthly Rank: #${payload.monthlyRank}`
            : "Verified on Hostinger DB!"
        );
        setPlayerInfo((prev) =>
          prev
            ? {
                ...prev,
                bestMonthlyScore: Math.max(prev.bestMonthlyScore || 0, payload.bestMonthlyScore || 0),
              }
            : prev
        );
        trackScoopRacerEvent("run_verified", {
          verified_score: payload.verifiedScore,
          end_reason: summary.endReason,
        });
        onScoreSubmitted?.();
      } catch {
        setSubmitState("offline");
        setVerifyMessage("Server submission endpoint unreachable in this environment. Deploy PHP + MySQL on Hostinger to save official leaderboard scores.");
      }
    },
    [onScoreSubmitted]
  );

  // Lazy-load Three.js engine inside client mount so ANSTAT site stays fast
  useEffect(() => {
    let cancelled = false;
    let engineInstance = null;
    const soundInstance = new ScoopRacerSoundEngine();
    soundRef.current = soundInstance;

    (async () => {
      try {
        const mod = await import("../../game/scoopRacer/ScoopRacerEngine");
        if (cancelled) return;
        if (!mod.isWebGLAvailable()) {
          setPhase("webgl_unsupported");
          return;
        }
        if (!canvasRef.current) return;
        engineInstance = new mod.ScoopRacerEngine({
          canvas: canvasRef.current,
          soundEngine: soundInstance,
          onHudUpdate: (nextHud) => setHud(nextHud),
          onRoundEnd: handleRoundEnd,
        });
        engineRef.current = engineInstance;
        setPhase("welcome");
      } catch {
        if (!cancelled) setPhase("webgl_unsupported");
      }
    })();

    return () => {
      cancelled = true;
      engineInstance?.dispose();
      soundInstance.dispose();
    };
  }, [handleRoundEnd]);

  // Countdown sequence before active gameplay starts
  useEffect(() => {
    if (phase !== "countdown") return;
    setCountdownVal(3);
    soundRef.current?.playCountdownBeep(false);

    const t1 = setTimeout(() => {
      setCountdownVal(2);
      soundRef.current?.playCountdownBeep(false);
    }, 750);
    const t2 = setTimeout(() => {
      setCountdownVal(1);
      soundRef.current?.playCountdownBeep(false);
    }, 1500);
    const t3 = setTimeout(() => {
      soundRef.current?.playCountdownBeep(true);
      const seed = activeRunRef.current?.seed || 20261224;
      setPhase("playing");
      engineRef.current?.startNewRound(seed);
      trackScoopRacerEvent("round_started");
    }, 2250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase]);

  // Auto-pause if player switches tabs during active run
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden" && phase === "playing") {
        engineRef.current?.setPaused(true);
        setPhase("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase]);

  const togglePause = useCallback(() => {
    if (phase === "playing") {
      engineRef.current?.setPaused(true);
      setPhase("paused");
    } else if (phase === "paused") {
      engineRef.current?.setPaused(false);
      setPhase("playing");
    }
  }, [phase]);

  const startFreshSessionWithSavedPlayer = useCallback(
    async (e) => {
      if (e) e.preventDefault();
      setRegError("");

      const normalized = normalizeInstagramHandle(instagramInput);
      if (!normalized) {
        setRegError("Enter a valid Instagram username (2-30 characters: letters, numbers, underscores, or single dots).");
        return;
      }
      if (!contactConsent) {
        setRegError("Please agree to the competition Instagram contact notice before playing.");
        return;
      }

      soundRef.current?.unlock();
      setIsRegistering(true);

      try {
        const res = await fetch("/api/scoop-racer/register.php", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            instagramUsername: normalized,
            contactConsent: true,
            publicUsernameOptIn: publicOptIn,
            promoOptIn: promoOptIn,
          }),
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("Server database API unavailable in this static preview.");
        }
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setRegError(data.error || "Could not register player session.");
          setIsRegistering(false);
          return;
        }

        setPlayerInfo(data.player);
        activeRunRef.current = data.run;
        setSubmitState("idle");
        setVerifyMessage("");
        trackScoopRacerEvent("player_registered");
        setIsRegistering(false);
        setPhase("countdown");
      } catch {
        setRegError(
          "Competition server (/api/scoop-racer/register.php) is offline in local static preview. Configure Hostinger PHP + MySQL to enable live registered runs."
        );
        setIsRegistering(false);
      }
    },
    [instagramInput, contactConsent, publicOptIn, promoOptIn]
  );

  // Desktop keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (phase === "playing") {
        if (e.code === "ArrowLeft" || e.code === "KeyA") {
          e.preventDefault();
          engineRef.current?.queueLaneMove(-1);
        } else if (e.code === "ArrowRight" || e.code === "KeyD") {
          e.preventDefault();
          engineRef.current?.queueLaneMove(1);
        } else if (e.code === "Space" || e.code === "KeyP" || e.code === "Escape") {
          e.preventDefault();
          togglePause();
        }
      } else if (phase === "paused") {
        if (e.code === "Space" || e.code === "KeyP" || e.code === "Escape") {
          e.preventDefault();
          togglePause();
        }
      } else if (phase === "welcome") {
        if (e.code === "Space") {
          e.preventDefault();
          soundRef.current?.unlock();
          setPhase("registration");
        }
      } else if (phase === "final_score") {
        if (e.code === "Space") {
          e.preventDefault();
          startFreshSessionWithSavedPlayer();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, togglePause, startFreshSessionWithSavedPlayer]);

  // Mobile Swipe Gestures
  const onTouchStart = (e) => {
    if (e.touches && e.touches[0]) {
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };
  const onTouchEnd = (e) => {
    if (!touchStartRef.current || phase !== "playing") return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
      engineRef.current?.queueLaneMove(dx < 0 ? -1 : 1);
    }
    touchStartRef.current = null;
  };

  const toggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    soundRef.current?.setSfxEnabled(next);
  };
  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundRef.current?.setMusicEnabled(next);
  };

  return (
    <div className="bg-white border-2 border-[#C4DFC9] rounded-3xl shadow-md overflow-hidden">
      {/* Top Arcade HUD Bar */}
      <div className="bg-[#18372A] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-6">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Time Left
            </span>
            <span
              data-testid="hud-timer"
              className={`text-lg sm:text-xl font-extrabold tabular-nums ${
                hud.timeRemaining <= 10 && phase === "playing" ? "text-[#FDE047] animate-pulse" : "text-white"
              }`}
            >
              {hud.timeRemaining}s
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Score
            </span>
            <span data-testid="hud-score" className="text-lg sm:text-xl font-extrabold tabular-nums text-white">
              {hud.score}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Personal Best
            </span>
            <span className="text-sm sm:text-base font-bold tabular-nums text-[#E8F3EB]">
              {Math.max(playerInfo?.bestMonthlyScore || 0, hud.score)}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Lives
            </span>
            <div className="flex items-center gap-1 mt-0.5" aria-label={`${hud.lives} lives remaining`}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`inline-block w-3.5 h-3.5 rounded-full transition-colors ${
                    i < hud.lives ? "bg-[#F472B6] ring-2 ring-white/40" : "bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>

          {hud.streak >= 3 && (
            <div className="bg-[#16804A] border border-[#4ADE80]/40 px-2.5 py-1 rounded-full text-xs font-extrabold text-[#FDE047]">
              {hud.streak} Streak · {hud.multiplierLabel}
            </div>
          )}
        </div>

        {/* Audio & Round Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSfx}
            aria-pressed={sfxEnabled}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            {sfxEnabled ? "SFX On" : "SFX Off"}
          </button>
          <button
            type="button"
            onClick={toggleMusic}
            aria-pressed={musicEnabled}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            {musicEnabled ? "Music On" : "Music Off"}
          </button>
          {(phase === "playing" || phase === "paused") && (
            <>
              <button
                type="button"
                onClick={togglePause}
                className="px-3 py-1.5 rounded-lg bg-[#E8F3EB] text-[#18372A] hover:bg-white text-xs font-bold transition-colors cursor-pointer"
              >
                {phase === "paused" ? "Resume" : "Pause"}
              </button>
              <button
                type="button"
                onClick={() => startFreshSessionWithSavedPlayer()}
                className="px-3 py-1.5 rounded-lg bg-[#F472B6] text-[#18372A] hover:bg-[#F9A8D4] text-xs font-bold transition-colors cursor-pointer"
              >
                Restart
              </button>
            </>
          )}
        </div>
      </div>

      {/* 3D Canvas Stage */}
      <div
        className="relative w-full aspect-[16/10] sm:aspect-[16/9] min-h-[360px] bg-[#E8F5EE] select-none touch-pan-y"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <canvas
          ref={canvasRef}
          aria-label="Scoop Racer 3D endless arcade canvas"
          className="w-full h-full block"
        />

        {/* STATE: LOADING */}
        {phase === "loading" && (
          <div className="absolute inset-0 bg-[#F4F7F4]/95 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-10 h-10 rounded-full border-4 border-[#C4DFC9] border-t-[#16804A] animate-spin mb-4" />
            <p className="text-base font-bold text-[#18372A]">Loading Scoop Racer 3D Engine...</p>
            <p className="text-xs text-[#68766E] mt-1">Preparing stylized 3D road, car &amp; ice creams</p>
          </div>
        )}

        {/* STATE: WEBGL UNSUPPORTED */}
        {phase === "webgl_unsupported" && (
          <div className="absolute inset-0 bg-white/95 flex flex-col items-center justify-center p-6 text-center">
            <h3 className="text-xl font-extrabold text-[#18372A] mb-2">WebGL Required for 3D Gameplay</h3>
            <p className="text-sm text-[#435149] max-w-md mb-5">
              Your browser or device currently has WebGL disabled. Enable hardware acceleration or switch to a modern browser to race in Scoop Racer 3D. You can still view the live leaderboard below.
            </p>
            <button type="button" onClick={onScrollToLeaderboard} className="btn-primary text-sm py-2.5 px-6">
              View Live Leaderboard
            </button>
          </div>
        )}

        {/* STATE: WELCOME SCREEN */}
        {phase === "welcome" && (
          <div className="absolute inset-0 bg-[#18372A]/82 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8">
            <div className="bg-white border border-[#C4DFC9] rounded-3xl max-w-lg w-full p-6 sm:p-8 text-center shadow-xl">
              <span className="badge-emerald text-[11px] mb-3">ANSTAT × SCOOPFUL · 60-SECOND SPRINT</span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#18372A] tracking-tight mb-2">
                Race. Collect. Win Free Ice Cream.
              </h3>
              <p className="text-sm text-[#435149] mb-5 leading-relaxed">
                Steer across 3 lanes for 60 seconds, collect Scoopful cones, cups, special sundaes &amp; golden scoops, and dodge road hazards to climb the monthly leaderboard.
              </p>

              <div className="grid grid-cols-3 gap-2 mb-6 text-xs">
                <div className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-xl p-2.5">
                  <div className="font-extrabold text-[#16804A]">+10 pts</div>
                  <div className="text-[#435149]">Cone / Cup / Scoop</div>
                </div>
                <div className="bg-[#EFF6FB] border border-[#BAE6FD] rounded-xl p-2.5">
                  <div className="font-extrabold text-[#0284C7]">+25 pts</div>
                  <div className="text-[#435149]">Berry Sundae</div>
                </div>
                <div className="bg-[#FEFCE8] border border-[#FDE047] rounded-xl p-2.5">
                  <div className="font-extrabold text-[#B45309]">+50 pts</div>
                  <div className="text-[#435149]">Golden Scoop</div>
                </div>
              </div>

              <button
                type="button"
                data-testid="welcome-start-btn"
                onClick={() => {
                  soundRef.current?.unlock();
                  setPhase("registration");
                }}
                className="btn-primary w-full py-3.5 text-base cursor-pointer"
              >
                Enter Competition Arena →
              </button>
              <p className="text-[11px] text-[#68766E] mt-3">
                Desktop: Arrow Keys / A &amp; D · Mobile: Swipe or Tap Left / Right
              </p>
            </div>
          </div>
        )}

        {/* STATE: PLAYER REGISTRATION */}
        {phase === "registration" && (
          <div className="absolute inset-0 bg-[#18372A]/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <form
              onSubmit={startFreshSessionWithSavedPlayer}
              className="bg-white border border-[#C4DFC9] rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-xl my-auto"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="badge-emerald text-[10px]">Player Registration</span>
                <button
                  type="button"
                  onClick={() => setPhase("welcome")}
                  className="text-xs font-semibold text-[#68766E] hover:text-[#18372A]"
                >
                  ← Back
                </button>
              </div>

              <h3 className="text-xl sm:text-2xl font-extrabold text-[#18372A] mb-1">
                Ready to race for free ice cream?
              </h3>
              <p className="text-xs text-[#435149] mb-4">
                Enter your Instagram handle so Scoopful can contact monthly winners. We never ask for a password, email, or phone number.
              </p>

              <div className="mb-3.5">
                <label htmlFor="sr-instagram-input" className="block text-xs font-bold text-[#18372A] mb-1">
                  Instagram username <span className="text-[#16804A]">*</span>
                </label>
                <input
                  id="sr-instagram-input"
                  name="instagramUsername"
                  type="text"
                  autoComplete="username"
                  required
                  value={instagramInput}
                  onChange={(e) => {
                    setInstagramInput(e.target.value);
                    if (regError) setRegError("");
                  }}
                  placeholder="@yourusername"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C4DFC9] focus:border-[#16804A] focus:outline-none text-sm font-medium text-[#18372A]"
                />
              </div>

              <div className="space-y-2.5 mb-4 text-xs text-[#435149]">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contactConsent}
                    onChange={(e) => setContactConsent(e.target.checked)}
                    required
                    className="mt-0.5 accent-[#16804A]"
                  />
                  <span>
                    I agree that ANSTAT and Scoopful may contact me through Instagram regarding competition results and prize fulfilment.{" "}
                    <span className="text-[#16804A] font-semibold">*</span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicOptIn}
                    onChange={(e) => setPublicOptIn(e.target.checked)}
                    className="mt-0.5 accent-[#16804A]"
                  />
                  <span>
                    Display my full @username on the public leaderboard (otherwise masked, e.g. @shi***r).
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoOptIn}
                    onChange={(e) => setPromoOptIn(e.target.checked)}
                    className="mt-0.5 accent-[#16804A]"
                  />
                  <span>
                    Optional: Also share occasional Scoopful × ANSTAT offers &amp; new arcade drops via Instagram.
                  </span>
                </label>
              </div>

              {regError && (
                <div
                  role="alert"
                  className="mb-3.5 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {regError}
                </div>
              )}

              <button
                type="submit"
                disabled={isRegistering}
                className="btn-primary w-full py-3 text-sm cursor-pointer disabled:opacity-60"
              >
                {isRegistering ? "Issuing Verified Race Session..." : "Start 60-Second Race →"}
              </button>

              <p className="text-[11px] text-[#68766E] mt-3 text-center">
                Covered by ANSTAT{" "}
                <Link to="/privacy" className="text-[#16804A] underline">
                  Privacy Policy
                </Link>{" "}
                &amp;{" "}
                <Link to="/terms" className="text-[#16804A] underline">
                  Campaign Terms
                </Link>
                .
              </p>
            </form>
          </div>
        )}

        {/* STATE: COUNTDOWN */}
        {phase === "countdown" && (
          <div className="absolute inset-0 bg-[#18372A]/45 flex flex-col items-center justify-center pointer-events-none">
            <div className="bg-white/95 border-2 border-[#16804A] rounded-3xl px-10 py-6 text-center shadow-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-[#16804A] mb-1">Get Ready</div>
              <div className="text-6xl font-extrabold text-[#18372A] tabular-nums">{countdownVal}</div>
            </div>
          </div>
        )}

        {/* STATE: PAUSED */}
        {phase === "paused" && (
          <div className="absolute inset-0 bg-[#18372A]/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-[#C4DFC9] rounded-3xl max-w-sm w-full p-6 text-center shadow-xl">
              <h3 className="text-2xl font-extrabold text-[#18372A] mb-2">Race Paused</h3>
              <p className="text-xs text-[#435149] mb-5">
                Current score: <strong className="text-[#18372A]">{hud.score}</strong> · {hud.timeRemaining}s remaining
              </p>
              <div className="flex flex-col gap-2.5">
                <button type="button" onClick={togglePause} className="btn-primary w-full py-2.5 text-sm cursor-pointer">
                  Resume Race (Space)
                </button>
                <button
                  type="button"
                  onClick={() => startFreshSessionWithSavedPlayer()}
                  className="btn-secondary w-full py-2.5 text-sm cursor-pointer"
                >
                  Start Fresh Round
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STATE: GAME OVER / FINAL SCORE */}
        {phase === "final_score" && roundSummary && (
          <div className="absolute inset-0 bg-[#18372A]/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-[#C4DFC9] rounded-3xl max-w-md w-full p-6 sm:p-7 text-center shadow-xl my-auto">
              <span className="badge-emerald text-[11px] mb-2">
                {roundSummary.endReason === "completed" ? "60s Finish Line Reached!" : "Out of Lives"}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#18372A] mb-1">
                Final Score: <span className="text-[#16804A]">{roundSummary.submittedScore}</span>
              </h3>
              <p className="text-xs text-[#68766E] mb-4">
                Player: {playerInfo?.displayUsername || "@racer"}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
                <div className="bg-[#F4F7F4] rounded-xl p-2.5 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.iceCreamsCollected}</div>
                  <div className="text-[#68766E]">Scoops</div>
                </div>
                <div className="bg-[#F4F7F4] rounded-xl p-2.5 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.maxStreak}</div>
                  <div className="text-[#68766E]">Max Streak</div>
                </div>
                <div className="bg-[#F4F7F4] rounded-xl p-2.5 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.durationSeconds}s</div>
                  <div className="text-[#68766E]">Duration</div>
                </div>
              </div>

              <div
                className={`mb-5 p-3 rounded-xl border text-xs font-medium ${
                  submitState === "verified"
                    ? "bg-[#E8F3EB] border-[#C4DFC9] text-[#18372A]"
                    : submitState === "rejected"
                    ? "bg-red-50 border-red-200 text-red-700"
                    : "bg-[#F4F7F4] border-[#E1E9E2] text-[#435149]"
                }`}
              >
                {verifyMessage || "Processing score..."}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => startFreshSessionWithSavedPlayer()}
                  className="btn-primary flex-1 py-3 text-sm cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onScrollToLeaderboard}
                  className="btn-secondary flex-1 py-3 text-sm cursor-pointer"
                >
                  Leaderboard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Touch & Keyboard Controls Bar */}
      <div className="bg-[#F4F7F4] border-t border-[#E1E9E2] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto justify-center">
          <button
            type="button"
            aria-label="Steer Left"
            onPointerDown={() => engineRef.current?.queueLaneMove(-1)}
            className="flex-1 sm:flex-none px-7 py-3 rounded-2xl bg-white hover:bg-[#E8F3EB] active:scale-95 border-2 border-[#C4DFC9] font-extrabold text-sm text-[#18372A] shadow-xs touch-manipulation cursor-pointer transition-transform"
          >
            ← Left
          </button>
          <button
            type="button"
            aria-label="Steer Right"
            onPointerDown={() => engineRef.current?.queueLaneMove(1)}
            className="flex-1 sm:flex-none px-7 py-3 rounded-2xl bg-white hover:bg-[#E8F3EB] active:scale-95 border-2 border-[#C4DFC9] font-extrabold text-sm text-[#18372A] shadow-xs touch-manipulation cursor-pointer transition-transform"
          >
            Right →
          </button>
        </div>

        <div className="text-xs text-[#68766E] text-center sm:text-right">
          <span className="font-semibold text-[#18372A]">Controls:</span> Arrow Keys / A &amp; D / Swipe / Tap Left &amp; Right &bull;{" "}
          <span className="font-semibold text-[#18372A]">Space:</span> Pause or Replay
        </div>
      </div>
    </div>
  );
}

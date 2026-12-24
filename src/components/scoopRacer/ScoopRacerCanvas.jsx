import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ROUND_DURATION_SEC,
  INITIAL_LIVES,
} from "../../game/scoopRacer/simulation";
import { ScoopRacerSoundEngine } from "../../game/scoopRacer/soundEngine";
import { trackScoopRacerEvent } from "../../utils/analytics";

const INSTAGRAM_REGEX = /^[a-z0-9._]{2,30}$/;
const SWIPE_THRESHOLD_PX = 34;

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
  const activeRunRef = useRef(null);
  const gestureRef = useRef(null);

  // Game UI states: loading | webgl_unsupported | welcome | registration | countdown | playing | paused | final_score
  const [phase, setPhase] = useState("loading");
  const [countdownVal, setCountdownVal] = useState(3);
  const [swipeFeedback, setSwipeFeedback] = useState(null); // 'left' | 'right' | null
  const [hud, setHud] = useState({
    score: 0,
    lane: 1,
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

  // Round completion & sharing state
  const [roundSummary, setRoundSummary] = useState(null);
  const [submitState, setSubmitState] = useState("idle"); // 'idle' | 'verifying' | 'verified' | 'rejected' | 'offline'
  const [verifyMessage, setVerifyMessage] = useState("");
  const [verifiedRank, setVerifiedRank] = useState(null);
  const [shareFeedback, setShareFeedback] = useState("");

  const handleRoundEnd = useCallback(
    async (summary) => {
      setRoundSummary(summary);
      setVerifiedRank(null);
      setShareFeedback("");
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
        setVerifiedRank(payload.monthlyRank || null);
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

  const triggerSwipeCue = useCallback((dir) => {
    setSwipeFeedback(dir < 0 ? "left" : "right");
    window.setTimeout(() => setSwipeFeedback(null), 160);
  }, []);

  // Robust Pointer-Events Swipe Controller (1 lane move per horizontal swipe >= 34px)
  const handleCanvasPointerDown = (e) => {
    if (phase !== "playing" || !e.isPrimary) return;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      triggered: false,
      lockAxis: null,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  const handleCanvasPointerMove = (e) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId || g.triggered || phase !== "playing") return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!g.lockAxis) {
      if (absY >= 26 && absY > absX * 1.4) {
        g.lockAxis = "y";
        return;
      }
      if (absX >= SWIPE_THRESHOLD_PX && absX > absY * 1.15) {
        g.lockAxis = "x";
        g.triggered = true;
        const dir = dx < 0 ? -1 : 1;
        engineRef.current?.queueLaneMove(dir);
        triggerSwipeCue(dir);
      }
    }
  };

  const resetGesture = (e) => {
    const g = gestureRef.current;
    if (g && (!e || g.pointerId === e.pointerId)) {
      gestureRef.current = null;
    }
  };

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

  // Native Web Share API with clean clipboard fallback (never exposes private @instagram handle)
  const handleShareScore = async () => {
    if (!roundSummary) return;
    const shareUrl = "https://anstat.co.in/scoop-racer";
    const shareTitle = "ANSTAT × SCOOPFUL | Scoop Racer";
    const rankClause = verifiedRank ? ` Ranked #${verifiedRank} this month!` : "";
    const shareText = `I scored ${roundSummary.submittedScore} pts collecting ${roundSummary.iceCreamsCollected} scoops in ANSTAT × SCOOPFUL Scoop Racer!${rankClause} Think you can beat my run? Play free to win Scoopful ice cream:`;

    trackScoopRacerEvent("share_score_click", { score: roundSummary.submittedScore });

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        setShareFeedback("Score shared!");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setShareFeedback("Score link copied to clipboard!");
    } catch {
      setShareFeedback(`Share this link: ${shareUrl}`);
    }
    window.setTimeout(() => setShareFeedback(""), 3500);
  };

  const personalBestDisplay = Math.max(playerInfo?.bestMonthlyScore || 0, hud.score, roundSummary?.submittedScore || 0);

  return (
    <div
      data-testid="scoop-racer-arena"
      data-lane={hud.lane}
      data-phase={phase}
      className="bg-white border-2 border-[#C4DFC9] rounded-2xl sm:rounded-3xl shadow-md overflow-hidden"
    >
      {/* Responsive Mobile-First HUD Bar */}
      <div className="bg-[#18372A] text-white px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <div className="grid grid-cols-4 sm:flex items-center gap-2.5 sm:gap-6 w-full sm:w-auto text-center sm:text-left">
          <div>
            <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Time
            </span>
            <span
              data-testid="hud-timer"
              className={`text-base sm:text-xl font-extrabold tabular-nums ${
                hud.timeRemaining <= 10 && phase === "playing" ? "text-[#FDE047] animate-pulse" : "text-white"
              }`}
            >
              {hud.timeRemaining}s
            </span>
          </div>

          <div>
            <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Score
            </span>
            <span data-testid="hud-score" className="text-base sm:text-xl font-extrabold tabular-nums text-white">
              {hud.score}
            </span>
          </div>

          <div>
            <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Best
            </span>
            <span className="text-sm sm:text-base font-bold tabular-nums text-[#E8F3EB]">
              {personalBestDisplay}
            </span>
          </div>

          <div className="flex flex-col items-center sm:items-start">
            <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#8FE3B0] font-bold block">
              Lives
            </span>
            <div className="flex items-center gap-1 mt-1" aria-label={`${hud.lives} lives remaining`}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`inline-block w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full transition-colors ${
                    i < hud.lives ? "bg-[#F472B6] ring-2 ring-white/40" : "bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Streak Badge + Touch-Sized Audio & Pause Controls */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto pt-1 sm:pt-0 border-t border-white/10 sm:border-t-0">
          {hud.streak >= 3 ? (
            <div className="bg-[#16804A] border border-[#4ADE80]/40 px-2.5 py-1 rounded-full text-[11px] font-extrabold text-[#FDE047]">
              {hud.streak}x · {hud.multiplierLabel}
            </div>
          ) : (
            <span className="text-[11px] text-[#8FE3B0] font-medium sm:hidden">
              {phase === "playing" ? "Swipe left / right on track" : "ANSTAT × SCOOPFUL"}
            </span>
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={toggleSfx}
              aria-pressed={sfxEnabled}
              className="min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer touch-manipulation"
            >
              {sfxEnabled ? "SFX On" : "SFX Off"}
            </button>
            <button
              type="button"
              onClick={toggleMusic}
              aria-pressed={musicEnabled}
              className="min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer touch-manipulation"
            >
              {musicEnabled ? "Music" : "Muted"}
            </button>
            {(phase === "playing" || phase === "paused") && (
              <button
                type="button"
                onClick={togglePause}
                className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E8F3EB] text-[#18372A] hover:bg-white text-[11px] sm:text-xs font-bold transition-colors cursor-pointer touch-manipulation"
              >
                {phase === "paused" ? "Resume" : "Pause"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Portrait-Friendly Mobile 3D Stage */}
      <div className="relative w-full h-[56vh] min-h-[340px] max-h-[540px] sm:h-auto sm:aspect-[16/9] sm:max-h-[580px] bg-[#E8F5EE] select-none overflow-hidden">
        <canvas
          ref={canvasRef}
          aria-label="Scoop Racer 3D endless arcade canvas — swipe left or right to switch lanes"
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={resetGesture}
          onPointerCancel={resetGesture}
          onLostPointerCapture={resetGesture}
          style={{ touchAction: phase === "playing" ? "none" : "pan-y" }}
          className="w-full h-full block cursor-grab active:cursor-grabbing"
        />

        {/* Subtle Swipe Visual Confirmation */}
        {swipeFeedback && phase === "playing" && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-4 ${
              swipeFeedback === "left" ? "left-4" : "right-4"
            } bg-[#18372A]/75 text-white text-xs font-extrabold px-3 py-1.5 rounded-full`}
          >
            {swipeFeedback === "left" ? "← Lane Left" : "Lane Right →"}
          </div>
        )}

        {/* STATE: LOADING */}
        {phase === "loading" && (
          <div className="absolute inset-0 bg-[#F4F7F4]/95 flex flex-col items-center justify-center p-5 text-center">
            <div className="w-10 h-10 rounded-full border-4 border-[#C4DFC9] border-t-[#16804A] animate-spin mb-4" />
            <p className="text-sm sm:text-base font-bold text-[#18372A]">Loading Scoop Racer 3D Engine...</p>
            <p className="text-xs text-[#68766E] mt-1">Preparing track, car &amp; ice creams</p>
          </div>
        )}

        {/* STATE: WEBGL UNSUPPORTED */}
        {phase === "webgl_unsupported" && (
          <div className="absolute inset-0 bg-white/95 flex flex-col items-center justify-center p-5 text-center overflow-y-auto">
            <h3 className="text-lg sm:text-xl font-extrabold text-[#18372A] mb-2">WebGL Required for 3D Gameplay</h3>
            <p className="text-xs sm:text-sm text-[#435149] max-w-md mb-5">
              Enable hardware acceleration or open on a modern mobile or desktop browser to race in Scoop Racer 3D. You can still view the live leaderboard below.
            </p>
            <button type="button" onClick={onScrollToLeaderboard} className="btn-primary text-sm py-3 px-6">
              View Live Leaderboard
            </button>
          </div>
        )}

        {/* STATE: WELCOME SCREEN */}
        {phase === "welcome" && (
          <div className="absolute inset-0 bg-[#18372A]/82 backdrop-blur-xs flex items-center justify-center p-3 sm:p-8 overflow-y-auto">
            <div className="bg-white border border-[#C4DFC9] rounded-2xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-8 text-center shadow-xl my-auto">
              <span className="badge-emerald text-[10px] sm:text-[11px] mb-2 sm:mb-3">ANSTAT × SCOOPFUL · 60S SPRINT</span>
              <h3 className="text-xl sm:text-3xl font-extrabold text-[#18372A] tracking-tight mb-2">
                Race. Collect. Win Free Ice Cream.
              </h3>
              <p className="text-xs sm:text-sm text-[#435149] mb-4 sm:mb-5 leading-relaxed">
                Swipe left &amp; right across 3 lanes for 60 seconds, collect scoops for streak multipliers, and dodge road hazards.
              </p>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mb-4 sm:mb-6 text-[11px] sm:text-xs">
                <div className="bg-[#F4F7F4] border border-[#E1E9E2] rounded-xl p-2 sm:p-2.5">
                  <div className="font-extrabold text-[#16804A]">+10 pts</div>
                  <div className="text-[#435149] truncate">Scoop / Cone</div>
                </div>
                <div className="bg-[#EFF6FB] border border-[#BAE6FD] rounded-xl p-2 sm:p-2.5">
                  <div className="font-extrabold text-[#0284C7]">+25 pts</div>
                  <div className="text-[#435149] truncate">Berry Sundae</div>
                </div>
                <div className="bg-[#FEFCE8] border border-[#FDE047] rounded-xl p-2 sm:p-2.5">
                  <div className="font-extrabold text-[#B45309]">+50 pts</div>
                  <div className="text-[#435149] truncate">Golden Scoop</div>
                </div>
              </div>

              <button
                type="button"
                data-testid="welcome-start-btn"
                onClick={() => {
                  soundRef.current?.unlock();
                  setPhase("registration");
                }}
                className="btn-primary w-full py-3.5 text-sm sm:text-base cursor-pointer"
              >
                Enter Competition Arena →
              </button>
              <p className="text-[11px] text-[#68766E] mt-2.5">
                Mobile: Swipe anywhere on track · Desktop: Arrow Keys / A &amp; D
              </p>
            </div>
          </div>
        )}

        {/* STATE: MOBILE-FIRST PLAYER REGISTRATION */}
        {phase === "registration" && (
          <div className="absolute inset-0 bg-[#18372A]/88 backdrop-blur-xs flex items-start sm:items-center justify-center p-2.5 sm:p-6 overflow-y-auto">
            <form
              onSubmit={startFreshSessionWithSavedPlayer}
              className="bg-white border border-[#C4DFC9] rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-7 shadow-xl my-auto"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="badge-emerald text-[10px]">Instagram Registration</span>
                <button
                  type="button"
                  onClick={() => setPhase("welcome")}
                  className="min-h-[36px] px-2 text-xs font-semibold text-[#68766E] hover:text-[#18372A] cursor-pointer"
                >
                  ← Back
                </button>
              </div>

              <h3 className="text-lg sm:text-2xl font-extrabold text-[#18372A] mb-1">
                Ready to race for free ice cream?
              </h3>
              <p className="text-xs text-[#435149] mb-3">
                No password required. Winners are contacted via Instagram DM.
              </p>

              <div className="mb-3">
                <label htmlFor="sr-instagram-input" className="block text-xs font-bold text-[#18372A] mb-1">
                  Instagram username <span className="text-[#16804A]">*</span>
                </label>
                <input
                  id="sr-instagram-input"
                  name="instagramUsername"
                  type="text"
                  inputMode="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  required
                  value={instagramInput}
                  onChange={(e) => {
                    setInstagramInput(e.target.value);
                    if (regError) setRegError("");
                  }}
                  placeholder="@yourusername"
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border-2 border-[#C4DFC9] focus:border-[#16804A] focus:outline-none text-base font-medium text-[#18372A]"
                />
              </div>

              <div className="space-y-1.5 mb-3 text-xs text-[#435149]">
                <label className="flex items-start gap-2.5 min-h-[44px] py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contactConsent}
                    onChange={(e) => setContactConsent(e.target.checked)}
                    required
                    className="mt-0.5 w-5 h-5 flex-shrink-0 accent-[#16804A]"
                  />
                  <span>
                    I agree that ANSTAT and Scoopful may contact me through Instagram regarding competition results and prize fulfilment.{" "}
                    <span className="text-[#16804A] font-semibold">*</span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 min-h-[40px] py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicOptIn}
                    onChange={(e) => setPublicOptIn(e.target.checked)}
                    className="mt-0.5 w-5 h-5 flex-shrink-0 accent-[#16804A]"
                  />
                  <span>
                    Show full @username on public leaderboard (default masked: @shi***r).
                  </span>
                </label>

                <label className="flex items-start gap-2.5 min-h-[40px] py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoOptIn}
                    onChange={(e) => setPromoOptIn(e.target.checked)}
                    className="mt-0.5 w-5 h-5 flex-shrink-0 accent-[#16804A]"
                  />
                  <span>
                    Optional: Also share occasional Scoopful × ANSTAT offers.
                  </span>
                </label>
              </div>

              {regError && (
                <div
                  role="alert"
                  className="mb-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {regError}
                </div>
              )}

              <button
                type="submit"
                disabled={isRegistering}
                className="btn-primary w-full min-h-[48px] py-3 text-sm sm:text-base font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isRegistering ? "Issuing Race Session..." : "START RACING →"}
              </button>

              <p className="text-[11px] text-[#68766E] mt-2.5 text-center">
                Covered by{" "}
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
            <div className="bg-white/95 border-2 border-[#16804A] rounded-3xl px-8 sm:px-10 py-5 sm:py-6 text-center shadow-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-[#16804A] mb-1">
                Swipe Left / Right to Steer
              </div>
              <div className="text-5xl sm:text-6xl font-extrabold text-[#18372A] tabular-nums">
                {countdownVal}
              </div>
            </div>
          </div>
        )}

        {/* STATE: PAUSED */}
        {phase === "paused" && (
          <div className="absolute inset-0 bg-[#18372A]/78 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-[#C4DFC9] rounded-2xl sm:rounded-3xl max-w-sm w-full p-5 sm:p-6 text-center shadow-xl">
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#18372A] mb-1.5">Race Paused</h3>
              <p className="text-xs text-[#435149] mb-5">
                Current score: <strong className="text-[#18372A]">{hud.score}</strong> · {hud.timeRemaining}s remaining
              </p>
              <div className="flex flex-col gap-2.5">
                <button type="button" onClick={togglePause} className="btn-primary w-full py-3 text-sm cursor-pointer">
                  Resume Race
                </button>
                <button
                  type="button"
                  onClick={() => startFreshSessionWithSavedPlayer()}
                  className="btn-secondary w-full py-3 text-sm cursor-pointer"
                >
                  Restart Fresh Round
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STATE: GAME OVER / FINAL SCORE + NATIVE SHARE */}
        {phase === "final_score" && roundSummary && (
          <div className="absolute inset-0 bg-[#18372A]/85 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white border border-[#C4DFC9] rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-7 text-center shadow-xl my-auto">
              <span className="badge-emerald text-[10px] sm:text-[11px] mb-2">
                {roundSummary.endReason === "completed" ? "60s Finish Line Reached!" : "Out of Lives"}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#18372A] mb-1">
                Final Score: <span className="text-[#16804A]">{roundSummary.submittedScore}</span>
              </h3>
              <p className="text-xs text-[#68766E] mb-3">
                Personal Best: <strong className="text-[#18372A]">{personalBestDisplay}</strong>
                {verifiedRank ? ` · Monthly Rank #${verifiedRank}` : ""}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-3 text-xs">
                <div className="bg-[#F4F7F4] rounded-xl p-2 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.iceCreamsCollected}</div>
                  <div className="text-[#68766E]">Scoops</div>
                </div>
                <div className="bg-[#F4F7F4] rounded-xl p-2 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.maxStreak}</div>
                  <div className="text-[#68766E]">Max Streak</div>
                </div>
                <div className="bg-[#F4F7F4] rounded-xl p-2 border border-[#E1E9E2]">
                  <div className="font-extrabold text-[#18372A]">{roundSummary.durationSeconds}s</div>
                  <div className="text-[#68766E]">Duration</div>
                </div>
              </div>

              <div
                className={`mb-4 p-2.5 sm:p-3 rounded-xl border text-xs font-medium ${
                  submitState === "verified"
                    ? "bg-[#E8F3EB] border-[#C4DFC9] text-[#18372A]"
                    : submitState === "rejected"
                    ? "bg-red-50 border-red-200 text-red-700"
                    : "bg-[#F4F7F4] border-[#E1E9E2] text-[#435149]"
                }`}
              >
                {verifyMessage || "Processing score..."}
              </div>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startFreshSessionWithSavedPlayer()}
                    className="btn-primary w-full py-3 text-sm cursor-pointer"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={onScrollToLeaderboard}
                    className="btn-secondary w-full py-3 text-sm cursor-pointer"
                  >
                    View Leaderboard
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="share-score-btn"
                  onClick={handleShareScore}
                  className="btn-outline w-full py-2.5 text-sm cursor-pointer"
                >
                  {shareFeedback ? shareFeedback : "Share Score"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Bottom Controls Bar (Swipe Primary on Mobile + Optional Touch Buttons) */}
      <div className="bg-[#F4F7F4] border-t border-[#E1E9E2] px-3 sm:px-5 py-2.5 sm:py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-center">
          <button
            type="button"
            aria-label="Steer Left"
            onPointerDown={() => engineRef.current?.queueLaneMove(-1)}
            className="flex-1 sm:flex-none min-h-[48px] px-6 py-2.5 rounded-2xl bg-white hover:bg-[#E8F3EB] active:scale-95 border-2 border-[#C4DFC9] font-extrabold text-sm text-[#18372A] shadow-xs touch-manipulation cursor-pointer transition-transform"
          >
            ← Left
          </button>
          <button
            type="button"
            aria-label="Steer Right"
            onPointerDown={() => engineRef.current?.queueLaneMove(1)}
            className="flex-1 sm:flex-none min-h-[48px] px-6 py-2.5 rounded-2xl bg-white hover:bg-[#E8F3EB] active:scale-95 border-2 border-[#C4DFC9] font-extrabold text-sm text-[#18372A] shadow-xs touch-manipulation cursor-pointer transition-transform"
          >
            Right →
          </button>
        </div>

        <div className="text-[11px] sm:text-xs text-[#68766E] text-center sm:text-right">
          <span className="font-semibold text-[#18372A]">Mobile:</span> Swipe anywhere on track &bull;{" "}
          <span className="font-semibold text-[#18372A]">Desktop:</span> Arrow keys / A &amp; D / Space
        </div>
      </div>
    </div>
  );
}

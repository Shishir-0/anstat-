/**
 * Shared Asia/Kolkata (IST) campaign deadline & status helpers for Scoop Racer frontend.
 * Synchronizes directly with backend srEvaluateCampaignState() in _bootstrap.php.
 */

export const CAMPAIGN_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_CAMPAIGN_END_ISO = "2026-12-27T23:59:00+05:30";
export const DEFAULT_CAMPAIGN_END_LABEL = "27 December 2026, 11:59 PM IST";

/**
 * Parse a YYYY-MM-DD HH:MM:SS datetime explicitly as Asia/Kolkata (+05:30).
 */
export function parseIstDateTimeMs(dateTimeStr) {
  if (!dateTimeStr || typeof dateTimeStr !== "string") {
    return Date.parse(DEFAULT_CAMPAIGN_END_ISO);
  }
  const trimmed = dateTimeStr.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : Date.parse(DEFAULT_CAMPAIGN_END_ISO);
  }
  const m = trimmed.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
  if (m) {
    const parsed = Date.parse(`${m[1]}T${m[2]}+05:30`);
    return Number.isFinite(parsed) ? parsed : Date.parse(DEFAULT_CAMPAIGN_END_ISO);
  }
  return Date.parse(DEFAULT_CAMPAIGN_END_ISO);
}

/**
 * Resolve authoritative campaign state across public leaderboard, game canvas, and admin UI.
 */
export function resolveCampaignDeadlineInfo(campaign, nowMs = Date.now()) {
  const endIso =
    campaign?.endDateIso ||
    campaign?.end_date_iso ||
    (campaign?.endDate ? `${campaign.endDate.trim().replace(" ", "T")}+05:30` : null) ||
    (campaign?.end_date ? `${campaign.end_date.trim().replace(" ", "T")}+05:30` : null) ||
    DEFAULT_CAMPAIGN_END_ISO;

  const endTimestampMs =
    typeof campaign?.endTimestamp === "number" && campaign.endTimestamp > 0
      ? campaign.endTimestamp * 1000
      : parseIstDateTimeMs(endIso);

  const rawConfigured = String(
    campaign?.configuredStatus || campaign?.campaignStatus || campaign?.campaign_status || "active"
  ).toLowerCase();

  const serverEffective = String(
    campaign?.effective_status || campaign?.campaignStatus || ""
  ).toLowerCase();

  const endedByDeadline = nowMs >= endTimestampMs;
  const isEnded =
    Boolean(campaign?.hasEnded || campaign?.has_ended) ||
    serverEffective === "ended" ||
    rawConfigured === "ended" ||
    endedByDeadline;

  const isPaused = !isEnded && (serverEffective === "paused" || rawConfigured === "paused");
  const effectiveStatus = isEnded ? "ended" : isPaused ? "paused" : "active";

  const secondsRemaining =
    effectiveStatus === "active"
      ? Math.max(0, Math.floor((endTimestampMs - nowMs) / 1000))
      : 0;

  return {
    timezone: campaign?.timezone || CAMPAIGN_TIMEZONE,
    endIso,
    endTimestampMs,
    endFormatted: campaign?.endDateFormatted || campaign?.end_date_formatted || DEFAULT_CAMPAIGN_END_LABEL,
    effectiveStatus,
    isEnded,
    isPaused,
    isReadOnly: isEnded,
    secondsRemaining,
  };
}

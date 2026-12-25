-- =============================================================================
-- ANSTAT x SCOOPFUL | SCOOP RACER — Production Database Schema
-- Target Engine: Hostinger MySQL 8.0+ / MariaDB 10.4+ (InnoDB + utf8mb4)
-- Import Target: Already selected database (e.g. u922874079_anstat_game) in phpMyAdmin
-- Safe Re-Run Policy: CREATE TABLE IF NOT EXISTS & INSERT IGNORE (preserves data)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Schema migration tracking
CREATE TABLE IF NOT EXISTS sr_schema_migrations (
  version VARCHAR(64) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Active competition configuration & rules metadata
CREATE TABLE IF NOT EXISTS sr_campaign_config (
  id INT UNSIGNED NOT NULL PRIMARY KEY,
  campaign_name VARCHAR(120) NOT NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  campaign_status ENUM('active', 'paused', 'ended') NOT NULL DEFAULT 'active',
  attempt_limit INT UNSIGNED NOT NULL DEFAULT 15,
  round_duration_seconds INT UNSIGNED NOT NULL DEFAULT 60,
  prize_description TEXT NOT NULL,
  delivery_eligibility TEXT NOT NULL,
  rules_version VARCHAR(32) NOT NULL DEFAULT 'v1.0',
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Registered Instagram players & consent audit trail
CREATE TABLE IF NOT EXISTS sr_players (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  instagram_username VARCHAR(64) NOT NULL,
  public_display_username VARCHAR(64) NOT NULL,
  public_username_opt_in TINYINT(1) NOT NULL DEFAULT 0,
  contact_consent TINYINT(1) NOT NULL DEFAULT 0,
  promo_opt_in TINYINT(1) NOT NULL DEFAULT 0,
  consent_version VARCHAR(32) NOT NULL,
  consent_text TEXT NOT NULL,
  consent_timestamp DATETIME NOT NULL,
  deletion_requested_at DATETIME NULL DEFAULT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  status ENUM('active', 'suspended', 'deletion_requested') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_sr_players_instagram (instagram_username),
  KEY idx_sr_players_status (status),
  KEY idx_sr_players_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Server-issued game sessions, seeds, input replays & verification state
CREATE TABLE IF NOT EXISTS sr_game_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_run_id CHAR(36) NOT NULL,
  player_id BIGINT UNSIGNED NOT NULL,
  run_token_hash CHAR(64) NOT NULL,
  random_seed INT UNSIGNED NOT NULL,
  competition_period CHAR(7) NOT NULL,
  submitted_score INT UNSIGNED NULL DEFAULT NULL,
  verified_score INT UNSIGNED NULL DEFAULT NULL,
  ice_creams_collected INT UNSIGNED NOT NULL DEFAULT 0,
  max_streak INT UNSIGNED NOT NULL DEFAULT 0,
  duration INT UNSIGNED NOT NULL DEFAULT 0,
  input_events_json MEDIUMTEXT NULL,
  suspicious_flags_json TEXT NULL,
  client_ip_hash CHAR(64) NOT NULL,
  run_status ENUM('issued', 'completed', 'rejected', 'expired') NOT NULL DEFAULT 'issued',
  started_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  completed_at DATETIME NULL DEFAULT NULL,
  verification_status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  UNIQUE KEY uq_sr_runs_public_id (public_run_id),
  UNIQUE KEY uq_sr_runs_token_hash (run_token_hash),
  KEY idx_sr_runs_player_started (player_id, started_at),
  KEY idx_sr_runs_ip_started (client_ip_hash, started_at),
  KEY idx_sr_runs_status (run_status, verification_status),
  CONSTRAINT fk_sr_runs_player FOREIGN KEY (player_id) REFERENCES sr_players(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Persistent verified leaderboard scores (monthly + all-time + historical)
CREATE TABLE IF NOT EXISTS sr_leaderboard_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NOT NULL,
  game_run_id BIGINT UNSIGNED NOT NULL,
  score INT UNSIGNED NOT NULL,
  ice_creams_collected INT UNSIGNED NOT NULL DEFAULT 0,
  competition_period CHAR(7) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_sr_lb_run (game_run_id),
  KEY idx_sr_lb_monthly_rank (competition_period, score, created_at, id),
  KEY idx_sr_lb_alltime_rank (score, created_at, id),
  KEY idx_sr_lb_player_period (player_id, competition_period, score),
  CONSTRAINT fk_sr_lb_player FOREIGN KEY (player_id) REFERENCES sr_players(id) ON DELETE CASCADE,
  CONSTRAINT fk_sr_lb_run FOREIGN KEY (game_run_id) REFERENCES sr_game_runs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Staff winner verification, Instagram contact & Scoopful prize redemption
CREATE TABLE IF NOT EXISTS sr_prize_redemptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NOT NULL,
  leaderboard_entry_id BIGINT UNSIGNED NOT NULL,
  competition_period CHAR(7) NOT NULL,
  winner_status ENUM('eligible', 'confirmed', 'disqualified') NOT NULL DEFAULT 'eligible',
  contact_status ENUM('pending', 'contacted', 'responded', 'unreachable') NOT NULL DEFAULT 'pending',
  redemption_status ENUM('unclaimed', 'scheduled', 'redeemed', 'expired') NOT NULL DEFAULT 'unclaimed',
  contacted_at DATETIME NULL DEFAULT NULL,
  redeemed_at DATETIME NULL DEFAULT NULL,
  internal_notes TEXT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_sr_prize_entry (leaderboard_entry_id),
  KEY idx_sr_prize_period (competition_period, winner_status),
  CONSTRAINT fk_sr_prize_player FOREIGN KEY (player_id) REFERENCES sr_players(id) ON DELETE CASCADE,
  CONSTRAINT fk_sr_prize_entry FOREIGN KEY (leaderboard_entry_id) REFERENCES sr_leaderboard_entries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Security audit log for tampered tokens, speedhacks, score manipulation & failed logins
CREATE TABLE IF NOT EXISTS sr_suspicious_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NULL DEFAULT NULL,
  game_run_id BIGINT UNSIGNED NULL DEFAULT NULL,
  event_type VARCHAR(64) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  client_ip_hash CHAR(64) NOT NULL,
  details_json TEXT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_sr_suspicious_created (created_at),
  KEY idx_sr_suspicious_type (event_type),
  KEY idx_sr_suspicious_player (player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Staff console authentication accounts (password_hash stored via bcrypt/argon2id)
CREATE TABLE IF NOT EXISTS sr_staff_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL DEFAULT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_sr_staff_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Self-service player privacy & data deletion request log
CREATE TABLE IF NOT EXISTS sr_data_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  player_id BIGINT UNSIGNED NULL DEFAULT NULL,
  instagram_username VARCHAR(64) NOT NULL,
  notes VARCHAR(500) NULL DEFAULT NULL,
  status ENUM('open', 'completed') NOT NULL DEFAULT 'open',
  requested_at DATETIME NOT NULL,
  KEY idx_sr_dr_username (instagram_username, requested_at),
  KEY idx_sr_dr_status (status, requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Initial default campaign rule configuration (no fake players or scores seeded)
INSERT IGNORE INTO sr_campaign_config (
  id,
  campaign_name,
  start_date,
  end_date,
  campaign_status,
  attempt_limit,
  round_duration_seconds,
  prize_description,
  delivery_eligibility,
  rules_version,
  updated_at
) VALUES (
  1,
  'ANSTAT x SCOOPFUL | Scoop Racer Monthly Championship',
  '2026-12-01 00:00:00',
  '2027-03-31 23:59:59',
  'active',
  15,
  60,
  'Complimentary Scoopful handcrafted ice cream reward pack for top verified monthly leaderboard finishers.',
  'Deliverable within active Scoopful Bengaluru service zones or redeemable at participating Scoopful Bengaluru outlets upon Instagram DM verification.',
  'sr-rules-2026-12',
  UTC_TIMESTAMP()
);

INSERT IGNORE INTO sr_schema_migrations (version, applied_at)
VALUES ('001_scoop_racer_schema', UTC_TIMESTAMP());

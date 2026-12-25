# ANSTAT × SCOOPFUL — Hostinger MySQL & PHP Production Deployment Guide

## 1. Exact File Placement on Hostinger

Upload the compiled `dist/` directory contents into Hostinger `public_html/`, and place your database secret config **outside `public_html/`** at your verified Hostinger account private path:

```text
/home/u922874079/
├── private/
│   └── scoop-racer/
│       └── scoop-racer.config.php         <-- OUTSIDE public_html (chmod 640; verify actual account home path)
└── domains/anstat.co.in/public_html/      <-- Contents of built dist/ (verify actual docroot in hPanel)
    ├── .htaccess
    ├── index.html
    ├── assets/
    ├── scoop-racer/index.html
    ├── scoop-racer/admin/index.html
    └── api/
        ├── enquiry.php                    <-- Existing ANSTAT enquiry endpoint (untouched)
        ├── mcp.php                        <-- Existing ANSTAT MCP server (untouched)
        └── scoop-racer/
            ├── _bootstrap.php             <-- Blocked from HTTP by .htaccess
            ├── config.php                 <-- Blocked from HTTP by .htaccess
            ├── database.php               <-- Blocked from HTTP by .htaccess (PDO singleton + health helper)
            ├── health.php                 <-- GET /api/scoop-racer/health.php
            ├── register.php               <-- POST /api/scoop-racer/register.php
            ├── submit.php                 <-- POST /api/scoop-racer/submit.php
            ├── leaderboard.php            <-- GET /api/scoop-racer/leaderboard.php
            ├── privacy-request.php        <-- POST /api/scoop-racer/privacy-request.php
            ├── admin-auth.php             <-- GET/POST /api/scoop-racer/admin-auth.php
            ├── admin-winners.php          <-- GET/POST /api/scoop-racer/admin-winners.php
            ├── migrate.php                <-- POST /api/scoop-racer/migrate.php (setup token protected)
            ├── lib/
            │   └── replay.php             <-- Blocked from HTTP by .htaccess
            └── migrations/
                └── 001_scoop_racer_schema.sql  <-- Blocked from HTTP by .htaccess
```

## 2. Hostinger MySQL Database & Outside-Webroot Config

Your imported Hostinger MySQL database **`u922874079_anstat_game`** already includes all 9 `sr_*` tables (`sr_campaign_config`, `sr_data_requests`, `sr_game_runs`, `sr_leaderboard_entries`, `sr_players`, `sr_prize_redemptions`, `sr_schema_migrations`, `sr_staff_users`, `sr_suspicious_logs`).

1. In **Hostinger hPanel -> Databases -> Management**:
   - Confirm the MySQL user assigned full privileges to `u922874079_anstat_game` and note `DB_HOST`, `DB_USER`, and `DB_PASS`.
2. **Verify your actual Hostinger home directory path** via SSH (`pwd` / `realpath .`) or hPanel File Manager before uploading.
3. Upload `config/scoop-racer.config.php` to `/home/u922874079/private/scoop-racer/scoop-racer.config.php` (**outside `public_html/`**, `chmod 640`).
   - If your Hostinger account home differs from `/home/u922874079`, set `SetEnv SCOOP_RACER_CONFIG_PATH /actual/path/scoop-racer.config.php` on the server or adjust the account-relative `private/scoop-racer/` folder.

## 3. Seed Staff Admin (Since Schema Is Already Imported)

Because `u922874079_anstat_game` already has the schema imported, you can either:

Option A (Via protected setup endpoint — idempotent migration + admin seed):
```bash
curl -X POST https://anstat.co.in/api/scoop-racer/migrate.php \
  -H "Content-Type: application/json" \
  -H "X-Setup-Token: <YOUR_ONE_TIME_SETUP_TOKEN>" \
  -d '{"seedAdmin":{"username":"anstat_admin","password":"<12+_CHAR_STRONG_PASSWORD>","fullName":"ANSTAT Admin"}}'
```
Then remove or rotate `SCOOP_RACER_ADMIN_SETUP_TOKEN` in `scoop-racer-config.php`.

Option B (Via Hostinger phpMyAdmin SQL on `u922874079_anstat_game`):
- Insert an admin user row into `sr_staff_users` using a bcrypt/argon2 hash generated via `php -r "echo password_hash('<12+_CHAR_STRONG_PASSWORD>', PASSWORD_DEFAULT);"`.

## 4. Local Development Setup (Vite + PHP + MySQL)

Static Vite preview does NOT execute `.php` files. For full local end-to-end testing:
1. Set local DB credentials in an untracked `public/api/scoop-racer/config.local.php` (gitignored).
2. Run a local PHP dev server:
   ```bash
   php -S 127.0.0.1:8000 -t public
   ```
3. Set `VITE_DEV_API_PROXY_TARGET=http://127.0.0.1:8000` in `.env.local` and start Vite (`npm run dev`). Vite will proxy `/api/*` cleanly to PHP.

## 5. Post-Deployment Verification Commands

```bash
# 1. Database health check (expects 200 {"api":"available","database":"connected","schema":"compatible"})
curl -i https://anstat.co.in/api/scoop-racer/health.php

# 2. Protected config/helper files MUST return 403 Forbidden
curl -I https://anstat.co.in/api/scoop-racer/config.php
curl -I https://anstat.co.in/api/scoop-racer/database.php
curl -I https://anstat.co.in/api/scoop-racer/_bootstrap.php
curl -I https://anstat.co.in/api/scoop-racer/migrations/001_scoop_racer_schema.sql

# 3. Public leaderboard returns masked handles & active campaign metadata
curl -i https://anstat.co.in/api/scoop-racer/leaderboard.php
```

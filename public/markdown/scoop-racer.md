# ANSTAT × SCOOPFUL | SCOOP RACER

> URL: https://anstat.co.in/scoop-racer
> Tagline: "Race. Collect. Win Free Ice Cream."
> Powered By: ANSTAT & Scoopful (`https://scoopful.in/`)

## Overview
Scoop Racer is a 3D three-lane endless arcade challenge engineered by ANSTAT in partnership with Scoopful, a Bengaluru-based handcrafted small-batch ice cream brand.

## Rules & Mechanics
- **Round Duration**: Fixed 60-second sprint per competition run so every leaderboard score is directly comparable.
- **Lives**: 3 lives per round; collisions with road barriers, traffic vans, or potholes cost 1 life and reset the collection streak.
- **Controls**:
  - Desktop: Arrow Left / Right, A / D keys, Space to pause or replay.
  - Mobile: Touch swipe left / right or responsive on-screen Left / Right buttons.
- **Scoring**:
  - Ordinary ice cream (cones, cups, scoops): 10 points
  - Special Berry Sundae collectible: 25 points
  - Golden Scoop collectible: 50 points
  - Consecutive streak multipliers activate automatically at 5 (1.25x), 10 (1.5x), and 15 (2.0x) pickups.

## Server-Authoritative Leaderboard & Anti-Cheat
- Each session issues a signed run token and deterministic random seed on Hostinger MySQL/MariaDB.
- Browser inputs are replayed independently server-side before scores enter monthly or all-time rankings.
- Ties break deterministically in favor of the player who achieved the score first.

## Privacy & Prize Eligibility
- Players register with their Instagram handle and explicit consent so Scoopful can DM monthly winners.
- Public leaderboards display masked usernames (for example `@shi***r`) unless the player opts in.
- Physical ice cream reward delivery applies to serviceable zones in Bengaluru or participating Scoopful Bengaluru outlets.

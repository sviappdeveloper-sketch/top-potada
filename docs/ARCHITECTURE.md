# Architecture — Top Potada

> Owned by the architect (Claude). Implementers (Gemini / Jules) read this, but do not edit it.
> Detailed history and current state: `CLAUDE.md` (Turkish).

## Purpose
Fun, fast basketball game with real online play.

## Platforms and technology
- Web game (HTML/vanilla JS, canvas) in Android (Java) and iOS (Swift) WebViews.
- Firebase project `top-potada` (Auth incl. Google, Firestore for online rooms, leagues, rankings), Crashlytics.
- AdMob (no ads for the admin account).

## Repository layout
- `public/` game + web pages.
- `android/`, `ios/` wrappers.
- `tool/` tests and store scripts.
- `play-store/`, `app-store/` store material.

## Data and backend
- Each account has its own lives, BP and progress in Firestore.

## Build and release
- Bump versionCode + push to `main` = Play closed testing upload (architect handles versions).
- iOS via TestFlight / `asc-gonder`.

## Product requirements (must not regress)
- Adventure mode has 100 levels with increasing difficulty.
- BP and lives: win 10 BP, draw 3 BP, every 30 BP = 1 life. Lives max 10, never more. 1st place in tournament or league +2 lives; rewarded ad +2 lives.
- BP and lives on the right edge; ☰ menu next to lives, below the iPhone notch.
- League tiers Bronze, Silver, Gold, Diamond; 🥇 next to Gold players' nicknames, 💎 next to Diamond.
- "Rakip bul" matches only real players. Code rooms play in turns and everyone sees the same result. Rooms max 5 players, with an "Odayı paylaş" button.
- "Tekrar oyna" keeps everyone in the same turn-based game.
- Disconnect >20 s: in 2-player games the remaining player wins; in bigger rooms the disconnected player is removed. Own disconnect >20 s removes you (−1 life).
- Streak texts: 3 "Güzel", 4 "Harika", 5 "Efsane".
- Android back and swipe go to the previous menu. In-game menu has sound, vibration and end-game (with "no points" warning).

## Decisions
- Single HTML game shared by web, Android and iOS.
- Keyless Play upload via Workload Identity (no key files in the repo).

## Workflow: architect → implementer
1. The owner tells Claude what they want (in Turkish).
2. Claude updates this file if the design changes and opens small GitHub issues labelled `gemini-task` (in English).
3. The owner asks Jules / Gemini to implement an issue. The implementer works on a `gemini/...` branch and opens a pull request.
4. Claude reviews the PR against the issue, `AGENTS.md` and this file. The owner merges only after review.
5. Merging to `main` may start builds or store uploads (see "Build and release"); version bumps and releases are done deliberately, not inside feature PRs.

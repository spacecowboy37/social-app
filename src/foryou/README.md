# For You (`foryou.club`) Feature Patches for `social-app`

This directory contains self-contained [For You](https://foryou.club) features built on top of `bluesky-social/social-app` so other Bluesky web/native client forks can adopt them without taking any `app.foryou.club` branding or telemetry changes.

All authenticated requests are proxied through the signed-in user's PDS using `atproto-proxy: did:web:foryou.club#fy_club`, so no extra OAuth scopes, API keys, or CORS configuration are required.

## Included Commits (`foryou-features` branch)

The `foryou-features` branch sits directly on top of `bluesky-social/social-app`'s `main` branch as a small stack of modular commits:

1. **Core API client & post screens** — `Also Liked`, `Find context`, `Why recommended`, `Mute in For You`, and `Ignore like` in the post menu (`src/foryou/api.ts`, `ForYouPostScreen.tsx`, `ForYouPostMenuItems.tsx`, plus minimal route/menu hooks).
2. **AI alt-text generator** — Adds a generate-alt-text button inside the image alt-text dialog (`GenerateAltTextButton.tsx`).
3. **For You translation endpoint (web)** — Uses `foryou.club` translation in `src/lib/translation/index.web.tsx`.
4. **Personalized reply sorting** — Adds personalized reply resorting, customizable ranking weights, alignment dot indicator, and OP thread ordering in `PostThread` (`usePersonalizedReplySort.ts`, `ReplyAlignmentDot.tsx`, `ReplySortWeightsDialog.tsx`).

## Adding to Another `social-app` Fork

Add this repository as a second git remote alongside `upstream` (`bluesky-social/social-app`) — your fork stays based on `upstream`, and you only cherry-pick the commits you want:

```bash
git remote add foryou https://github.com/spacecowboy37/social-app.git
git fetch foryou

# Inspect the available feature commits:
git log --oneline upstream/main..foryou/foryou-features

# Cherry-pick all of them (or pick individual commit SHAs):
git cherry-pick upstream/main..foryou/foryou-features
```

Alternatively, you can generate patch files with `git format-patch upstream/main..foryou/foryou-features` and apply them with `git am -3 *.patch`.

## Client Identification

Requests send an `x-foryou-client` header set to `FORYOU_CLIENT_ID` in `src/foryou/api.ts`:

- Defaults to `window.location.hostname` on web (or `'social-app'` on native).
- Can be overridden at build time with `EXPO_PUBLIC_FORYOU_CLIENT_ID=your-client-name`.

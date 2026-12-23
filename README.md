# Growbite Local — Social Media Workspace

A browser-only redesign of the original Growbite application. React UI with TypeScript domain/storage modules. No server, API, database service, Docker image, authentication token, or payment setup. The initial workspace is empty.

## Development

Use Node.js 24 (npm included).

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:5173. The development command builds and serves static assets via esbuild, not an application backend.

```bash
npm test
npm run build
```

Build output is in dist/.

## Cloudflare Pages

Connect this directory as a GitHub repository through Workers & Pages > Create > Pages > Connect to Git. Select the repository and configure:

- Framework: None
- Build command: npm run build
- Build output directory: dist
- Root directory: repository root
- Environment variable NODE_VERSION: 24

No Worker, D1 binding, environment secrets, or container is required. Alternatively upload the generated dist directory using Pages Direct Upload. Follow the host's current free-plan limits. Static hosting does not synchronize browser data.

## Usage

1. Create a workspace for each brand or personal profile.
2. Add social profiles manually (name, platform, and optional HTTPS profile URL). No social credentials are collected.
3. Use Content Studio to make separate captions and optional images for selected accounts.
4. Save a draft, schedule a reminder, or prepare a post. Copy its caption, open the platform, upload the media yourself, then mark the post published. A scheduled item is never sent automatically.
5. Record follower counts, reach and engagement counts from the provider dashboard. Record the snapshot date. Reach/engagement are optional and no live metrics are fetched.
6. Create campaigns and UTM-tagged HTTPS links, then manually record click totals obtained from your own analytics system.
7. Add competitor research notes, library images or media URLs, and download a CSV report.

## Backup and storage

- IndexedDB stores the entire workspace state, including attached local images, using an atomic read/write transaction. No data is seeded.
- LocalStorage stores theme preference only.
- Export JSON from the sidebar or Settings. Import JSON validates version, field types, reference integrity, known record kinds, allowed HTTPS URLs and image data URLs, and duplicate IDs before writing. Import replaces the entire local dataset after confirmation, so export first.
- Files must use the growbite-local format version 1. Go/Workers encrypted snapshots are not directly importable.
- Local images: PNG, JPEG, WebP and GIF, maximum 3 MB per image. Remote image previews require network access; remote URLs are backed up as URLs, not their contents. Total state/backup size is capped at approximately 25 MB.
- Data is scoped to the browser profile and exact website origin; changing the port, domain, or browser creates a separate local store. Browser data clearing, private browsing, device loss or storage eviction can remove data. Backups are unencrypted, so keep them private.
- There is no account authentication, cloud synchronization, automatic publishing, live traffic counter or AI integration. Web hosting is static; after assets load, local data operations do not need a server. This is not a service-worker offline installable PWA.
- Tests cover the domain and JSON validation. Full browser smoke test was attempted but Chromium was unavailable in the execution environment; browser persistence and download interaction should be checked on your machine.

## Structure

- src/main.jsx — dashboard and navigation
- src/screens.jsx — content studio, calendar, reports and charts
- src/components.jsx — UI components
- src/model.ts — domain validation, mutations and backup format
- src/storage.ts — native IndexedDB and file operations
- src/api.js — in-browser adapter, no network requests
- tests/ — domain tests
- public/_headers — static security headers

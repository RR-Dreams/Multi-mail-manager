# Multi Mail Manager

Centralized inbox and intelligent filtering for multiple connected Gmail accounts with OTP-based authentication and a WhatsApp action pipeline.

## Features

- OTP-only auth (phone number) – Google OAuth only for connecting mailboxes.
- Connect and manage multiple Gmail accounts.
- Unified inbox view + per-filter (rule) views.
- Custom filter (rule) creation with four condition types (sender, subject, body, custom) and priority + action_type preset to `whatsapp`.
- Real-time stats (filtered emails, unread counts, today’s volume, active filters, connected accounts) with client-side caching.
- Email preview with full message body parsing.
- Dark, minimal UI using Tailwind + shadcn-ui components.
- Context-level caching layer to avoid repeated API hits (stats, accounts, filters, emails).

## Tech Stack

| Layer        | Stack                              |
|--------------|-------------------------------------|
| Build Tool   | Vite                                |
| Language     | TypeScript                          |
| UI Library   | React + shadcn-ui                   |
| Styling      | Tailwind CSS                        |
| Icons        | Lucide                              |
| HTTP Client  | Axios (with interceptors)           |

## Getting Started

Prerequisites:
- Node.js (LTS). Recommended: install via [nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

Clone and run:

```sh
git clone <YOUR_GIT_URL>
cd multi-inbox-ai
npm install
npm run dev
```

Open the local development URL printed in the terminal (typically `http://localhost:5173`).

## Project Structure (Summary)

```
src/
	context/        # AppContext with caching (stats, filters, accounts, emails)
	services/       # API clients (auth, gmail, filters, users)
	components/     # Layout, dashboard, UI primitives (shadcn)
	pages/          # Route-level pages (Dashboard, Settings, ConnectEmail, etc.)
	lib/            # Utilities (class merging, etc.)
```

## Caching Layer Overview

The `AppContext` exposes cache-backed getters:

- `getStats({ force? })`
- `getAccounts({ force? })`
- `getFilters({ force? })`
- `getEmails(params, { force? })`

Each has a TTL (default ~45–60s). Use `force: true` to bypass cache.

Example usage inside a component:

```tsx
const { getEmails, getStats } = useApp();
useEffect(() => {
	(async () => {
		const list = await getEmails({ filter: 'all' });
		const stats = await getStats();
	})();
}, []);
```

## Environment Variables

Set `VITE_API_BASE_URL` in a `.env` file (or rely on dev proxy `/api`).

```
VITE_API_BASE_URL=https://your-api-host/api/v1
```

## Scripts

```sh
npm run dev      # Start development server
npm run build    # Production build
npm run preview  # Preview production build locally
```

## Deployment

Any static hosting that serves the `dist/` output works (e.g. Netlify, Vercel, Cloudflare Pages). Build first:

```sh
npm run build
```

Upload the `dist` folder or point your platform to it.

## Contributing

1. Fork / branch.
2. Make changes.
3. Ensure no TypeScript errors and app boots locally.
4. Commit with clear messages.
5. Open a PR.

## License

Proprietary (adjust if you choose an open-source license). Add a LICENSE file to formalize.

## Notes

Remove or adjust placeholder values like `<YOUR_GIT_URL>` before sharing externally.


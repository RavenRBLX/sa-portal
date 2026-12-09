# Students' Association Portal

Full Zite workspace export (ZiteJS / TanStack Start monorepo).

- `apps/students-association-portal/` – the portal app
- `packages/components/` – shared UI components (shadcn/ui)
- `.zite/` – generated database SDK and schema types

## Run locally

```bash
npm install
cd apps/students-association-portal
npm run dev
```

Data, sign-in and integrations are served by the Zite platform, so the app needs the Zite workspace (`zite.config.json`) to load live data.

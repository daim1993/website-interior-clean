# Eleve Interior Website

Custom luxury interior-design website and web app with public pages, gallery, materials library, room builder, CMS/admin tools, accounts, client portal, analytics, billing hooks, backups, and production runbook.

## Run Locally

```bash
cd server
npm install
npm start
```

Open `http://127.0.0.1:4000/`.

## Room Builder

| File | What it does |
| --- | --- |
| `builder.html`, `builder.css` | The page and its styles |
| `builder-core.js` | Furnishing, design checks, plan generation, cost, file validation. Shared with the server |
| `builder-draw.js` | Draws plans for the screen, PDF and PNG |
| `builder-3d.js` | 3D view, walk-through and OBJ |
| `builder-app.js` | The editor |
| `builder-cloud.js` | Device autosave, cloud projects, history and sharing |
| `vendor/` | Local copies of three.js, cannon-es, jsPDF and the fonts |

## Production Setup

Copy `server/.env.example` into your deployment environment and set real values for:

- `SECRET`
- `ADMIN_PASSWORD`
- `APP_URL`
- `ORIGINS`
- `DATABASE_URL`
- `STRIPE_SECRET`
- `STRIPE_PRICE_PRO`
- `STRIPE_WEBHOOK_SECRET`
- `SUPPORT_EMAIL`

See `PRODUCTION.md` for launch, payment, backup, QA, and rollback details.

## Verification

```bash
cd server
npm audit --audit-level=moderate
npm test
node --check server.js
```

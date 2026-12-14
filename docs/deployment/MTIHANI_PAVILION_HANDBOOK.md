# Mtihani Platform — Sovereign Pavilion, Vercel & Perpetual Deployment Handbook

> **Version:** `2.0.0` (matches commit `fa2ad21+`)  
> **Scope:** Independent, self-contained operational handbook for deploying **Mtihani Platform** across **Vercel** (frontend SPA), **HP Pavilion / Linux Docker Host** (Express 5 API + PostgreSQL 16), and **Perpetual** (ASADF Room `:5050` + WhatsApp Gateway `:8085` / `:5174`).

---

## 1. Production Architecture & Topology

```mermaid
flowchart LR
    U["Candidates, Teachers & Principals"] -->|"HTTPS SPA"| V["Vercel Production (dist/ + vercel.json)"]
    V -->|"HTTPS API Requests (VITE_API_URL + CORS)"| CF["Cloudflare Tunnel / Reverse Proxy (HTTPS)"]
    CF -->|"http://127.0.0.1:8098"| APP["mtihani-app Container (Node 22 Alpine, Non-Root)"]
    APP <-->|"Pooled SQL (maxConnections=20)"| PG[("mtihani-postgres (PostgreSQL 16 + mtihani_pgdata)")]
    APP -->|"POST /api/orders/webhook (Non-Blocking)"| ROOM["Perpetual Room Service (:5050)"]
    APP -->|"POST /api/notify-group & /api/send-message"| WA["Perpetual WhatsApp Gateway (:8085 / :5174)"]
```

### Why This Split Works Cleanly
- **Vercel** serves static React chunks (`250 kB` core + lazy-loaded portals) globally over CDN with zero cold starts, using `vercel.json` for client-side SPA routes (`/student`, `/teacher`, `/institution`, `/admin`, `/analytics`, `/for-teachers`, `/trust`).
- **Pavilion Docker + PostgreSQL 16** runs a single long-lived Node + PostgreSQL stack with persistent storage (`mtihani_pgdata`), strict per-IP rate limiting (`authLimiter`, `submitLimiter`), and direct loopback access (`host.docker.internal`) to Perpetual.

---

## 2. Pre-Flight Checklist & Environment Variables

### 2.1 Backend `.env` on HP Pavilion (`chmod 600 .env`)

Create `.env` inside `mtihani-platform/` on Pavilion (never commit it to Git):

| Variable | Required in Prod | Recommended Value / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `POSTGRES_DB` | No (default `mtihani`) | `mtihani` | Database name |
| `POSTGRES_USER` | No (default `mtihani`) | `mtihani` | Postgres role |
| `POSTGRES_PASSWORD` | **Yes** | `openssl rand -hex 24` | Database password |
| `MTIHANI_HOST_PORT` | No (default `8098`) | `8098` | Host port mapped to container `:4100` |
| `ENABLE_DEMO_SEED` | Recommended `false` | `false` | Set `false` in live production so `Mtihani2026!` demo users are **not** seeded |
| `AUTH_SECRET` | **Yes** | `openssl rand -hex 32` | HMAC token signing key (process fails fast if missing/weak in prod) |
| `ANALYTICS_SALT` | **Yes** | `openssl rand -hex 24` | Irreversible pseudonym key for zero-PII `interaction_events` |
| `CORS_ORIGIN` | **Yes** | `https://mtihani.tmsavannah.com,https://mitihani.vercel.app` | Comma-separated allowed frontend HTTPS origins |
| `PERPETUAL_ROOM_URL` | Optional | `http://host.docker.internal:5050` | Enables Perpetual ASADF order webhook bridge |
| `PERPETUAL_WHATSAPP_URL` | Optional | `http://host.docker.internal:8085` | Enables bound-invite DMs, guardian OTP notices & group alerts (or `:5174`) |
| `PERPETUAL_WHATSAPP_TOKEN` | Optional | `<bearer-secret>` | Optional bearer token if WhatsApp daemon requires auth |
| `PERPETUAL_FLOOR_GROUP` | No | `perpetua` | Floor ops alert channel (`KYC`, `Invites`, `Embargo Release`) |
| `PERPETUAL_OVERSIGHT_GROUP` | No | `Admin Oversight` | Executive payout summary channel |
| `PERPETUAL_HELPDESK_GROUP` | No | `IT Helpdesk` | Incident escalation channel |

### 2.2 Vercel Frontend Environment Variables

Set these in **Vercel Project Settings -> Environment Variables**:

| Variable | Example Value | Effect |
| :--- | :--- | :--- |
| `VITE_API_URL` | `https://mtihani-api.missperpetual.cloud` | Routes browser `fetch()` calls from Vercel to Pavilion backend |
| `VITE_DISABLE_DEMO_SWITCHER` | `true` | Hides the quick Demo Mode switcher buttons in production builds |

---

## 3. Step-by-Step Deployment on HP Pavilion

### 3.1 Clone & Generate Secrets
```bash
# On Pavilion (Ubuntu)
mkdir -p /opt/mtihani && cd /opt/mtihani
git clone https://github.com/Mercy-Em-t/mitihani.git .

cat > .env <<EOF
POSTGRES_DB=mtihani
POSTGRES_USER=mtihani
POSTGRES_PASSWORD=$(openssl rand -hex 24)
MTIHANI_HOST_PORT=8098
ENABLE_DEMO_SEED=false
AUTH_SECRET=$(openssl rand -hex 32)
ANALYTICS_SALT=$(openssl rand -hex 24)
CORS_ORIGIN=https://mtihani.tmsavannah.com
SUBMIT_RATE_LIMIT_MAX=40
AUTH_RATE_LIMIT_MAX=30
PERPETUAL_ROOM_URL=http://host.docker.internal:5050
PERPETUAL_WHATSAPP_URL=http://host.docker.internal:8085
EOF

chmod 600 .env
```

### 3.2 Boot PostgreSQL 16 & Mtihani App Container
```bash
docker compose -f docker-compose.pavilion.yml up -d --build
docker compose -f docker-compose.pavilion.yml ps
```

Verify local health & readiness on Pavilion before exposing HTTPS:
```bash
curl -fsS http://127.0.0.1:8098/api/health
# Expect: {"ok":true,"service":"mtihani-platform","db":{"engine":"postgres",...,"healthy":true}}

curl -fsS http://127.0.0.1:8098/api/ready
# Expect: {"ready":true,"engine":"postgres"}
```

*(Bootstrap note: when `ENABLE_DEMO_SEED=false`, insert your initial `PLATFORM_ADMIN` and `INSTITUTION_ADMIN` rows or register your first lecturer directly via `POST /api/auth/lecturers/register` and promote via SQL.)*

---

## 4. Exposing Backend via Cloudflare Tunnel (`cloudflared`)

1. Add the ingress rule **above** the catch-all `- service: http_status:404` in `/etc/cloudflared/config.yml`:
   ```yaml
   ingress:
     - hostname: mtihani-api.missperpetual.cloud
       service: http://127.0.0.1:8098
     # ... existing rules ...
     - service: http_status:404
   ```
2. Validate config & reload tunnel:
   ```bash
   sudo cloudflared tunnel ingress validate
   sudo systemctl restart cloudflared
   ```
3. In **Cloudflare DNS**, add an **orange-cloud Proxied `CNAME`** pointing `mtihani-api` (or your chosen subdomain) to your tunnel target (`<tunnel-id>.cfargotunnel.com`).
4. Verify external HTTPS:
   ```bash
   curl -fsS https://mtihani-api.missperpetual.cloud/api/health
   ```

---

## 5. Deploying the Frontend on Vercel

### Option A: GitHub Auto-Deploy (Recommended)
1. Go to **Vercel Dashboard -> Add New Project -> Import `Mercy-Em-t/mitihani`**.
2. Confirm settings (auto-detected from [`vercel.json`](../../vercel.json)):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add `VITE_API_URL` (`https://mtihani-api.missperpetual.cloud`) and `VITE_DISABLE_DEMO_SWITCHER` (`true`) under **Environment Variables**.
4. Click **Deploy**. Add your custom domain (e.g. `mtihani.tmsavannah.com`) under **Settings -> Domains** and add its DNS `CNAME` (`cname.vercel-dns.com`) at your registrar.
5. Add the final frontend origin (e.g. `https://mtihani.tmsavannah.com`) to `CORS_ORIGIN` in Pavilion `.env` and run `docker compose -f docker-compose.pavilion.yml up -d` so CORS reflects it immediately.

### Option B: CLI Deploy (PowerShell / Bash)
```bash
npx vercel login
npx vercel --prod --yes
```

---

## 6. Wiring Perpetual Room & WhatsApp Automation

`server/services/perpetualBridge.ts` pushes Mtihani lifecycle events asynchronously (`3.5s` timeout, non-blocking—if Perpetual is restarting, Mtihani exams & submissions stay 100% unaffected):

| Mtihani Event | Outbound Target | Payload Summary |
| :--- | :--- | :--- |
| **Lecturer Sign-Up (`PENDING_VERIFICATION`)** | WhatsApp `PERPETUAL_FLOOR_GROUP` | Teacher name, TSC number & subject awaiting approval |
| **Teacher Issues Bound Student Invite** | WhatsApp Direct DM (`guardianPhone`) + `floor` group | Sends single-use invite code `INV-...` directly to student/guardian |
| **Student Registers With Guardian Phone** | WhatsApp Direct DM (`guardianPhone`) | Kenya DPA 2019 minor-consent notice + admission number |
| **Teacher Releases Collective Scheme** | WhatsApp `floor` group | Records window unlock announcement |
| **Platform Admin Settles M-Pesa Payouts** | Perpetual Room (`POST /api/orders/webhook`) + `oversight` group | Logs settled B2C batch count & summary into Perpetual ASADF ledger |

Verify Perpetual connectivity at any time as `PLATFORM_ADMIN`:
```bash
curl -fsS -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>" \
  https://mtihani-api.missperpetual.cloud/api/perpetual/status
```

---

## 7. Day-2 Operations: Backups, Updates & Rollback

### 7.1 Daily Automated PostgreSQL Backups
Make the backup script executable and schedule a nightly `02:30 UTC` cron job on Pavilion:
```bash
chmod +x /opt/mtihani/scripts/backup-postgres.sh
(crontab -l 2>/dev/null; echo "30 2 * * * /opt/mtihani/scripts/backup-postgres.sh >> /var/log/mtihani-backup.log 2>&1") | crontab -
```
Run a manual test backup anytime:
```bash
sudo /opt/mtihani/scripts/backup-postgres.sh
```

### 7.2 Restoring from Backup
```bash
gunzip -c /var/backups/mtihani/mtihani_YYYYMMDD_HHMMSS.sql.gz | \
  docker exec -i mtihani-postgres psql -U mtihani -d mtihani
```

### 7.3 Zero-Friction App Upgrade & Rollback
```bash
# Upgrade
cd /opt/mtihani
git pull origin main
docker compose -f docker-compose.pavilion.yml up -d --build

# Check health
curl -fsS http://127.0.0.1:8098/api/health

# Rollback to previous commit if needed
git checkout <previous-commit-sha>
docker compose -f docker-compose.pavilion.yml up -d --build
```

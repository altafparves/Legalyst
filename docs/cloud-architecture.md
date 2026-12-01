# Legalyst Cloud Deployment Architecture

Last updated: 2026-12-01 · Live at **https://legalyst.duckdns.org**
Supersedes the Vercel / Render / Supabase layout in [infra.md](infra.md) (kept for history).

![Legalyst cloud architecture](assets/cloud-architecture.svg)

*Figure 1 – Production architecture. Sources: [SVG](assets/cloud-architecture.svg), [PNG for slides](assets/cloud-architecture.png).*

## 1. Summary

Legalyst runs as a single Docker Compose stack on one **Tencent Cloud Lighthouse** virtual server
(Singapore, 2 vCPU, 4 GB RAM, 60 GB SSD, Ubuntu 22.04). Lighthouse is Tencent's lightweight IaaS
product, comparable to **Amazon Lightsail** (its bigger sibling CVM ≈ EC2). Everything the product
needs runs on that server except the Google Gemini API.

| Concern | Choice | AWS analogue |
|---|---|---|
| Compute | Lighthouse VM + Docker Compose | EC2 / Lightsail |
| Block storage | 60 GB Cloud SSD, Docker volumes | EBS |
| Network firewall | Lighthouse firewall (L1) + `ufw` (L2) | Security Group + host firewall |
| DNS | DuckDNS `legalyst.duckdns.org` → server IPv4 | Route 53 |
| TLS + reverse proxy | Caddy 2, automatic Let's Encrypt | ALB + ACM |
| Database + vectors | PostgreSQL 16 + `pgvector` in a container | RDS for PostgreSQL |
| Backups | Daily `pg_dump` (7 days) + Lighthouse disk snapshots | RDS snapshots / EBS snapshots |
| Monitoring | Tencent monitoring + container healthchecks + `/health/db` | CloudWatch |
| CI/CD | GitHub Actions (CI now; SSH deploy workflow included) | CodePipeline |
| AI | Google Gemini API (embeddings + chat) | Bedrock |

## 2. Request flow

```mermaid
flowchart LR
    U["User browser"] -->|"1. DNS lookup"| D["DuckDNS<br/>legalyst.duckdns.org"]
    U -->|"2. HTTPS :443"| FW1["L1 Tencent firewall<br/>22 / 80 / 443"]
    FW1 --> FW2["L2 ufw + fail2ban"]
    FW2 --> C["Caddy 2<br/>TLS, HSTS, routing"]

    subgraph Docker["Docker Compose: legalyst"]
        C -->|"/"| FE["Next.js 16<br/>:3000"]
        C -->|"/api/v1 /auth /health"| BE["FastAPI<br/>:8000"]
        BE -->|"SQLAlchemy<br/>(network: data, internal)"| PG[("PostgreSQL 16<br/>+ pgvector")]
    end

    BE -->|"HTTPS"| G["Google Gemini<br/>embeddings + chat"]
    GH["GitHub Actions"] -->|"SSH :22"| FW1
```

Only Caddy publishes ports (80/443). The frontend and backend use `expose` (container network
only). Postgres sits on a Docker network marked `internal: true`: it has no route to the internet
and no published port.

## 3. Networking

| Layer | What it does | Where |
|---|---|---|
| DNS | A record for `legalyst.duckdns.org` → server public IPv4 | DuckDNS |
| L1 cloud firewall | Inbound allow-list: TCP 22, 80, 443 and ICMP only; everything else dropped before it reaches the VM | Tencent console → Firewall |
| L2 host firewall | `ufw` default-deny incoming, same three ports | `ufw status` |
| Brute-force defence | `fail2ban` bans repeat SSH failures for 1 h | `fail2ban-client status sshd` |
| Transport security | TLS 1.2/1.3 via Let's Encrypt, HSTS, HTTP→HTTPS redirect, HTTP/2 and HTTP/3 | [`deploy/Caddyfile`](../deploy/Caddyfile) |
| Reverse proxy routing | `/api/v1/*`, `/auth/*`, `/health*`, `/docs`, `/openapi.json` → FastAPI; everything else → Next.js | `deploy/Caddyfile` |
| Container networks | `edge` (Caddy, frontend, backend) and `data` (backend ↔ Postgres, internal only) | [`docker-compose.prod.yml`](../docker-compose.prod.yml) |
| SSH access | Key-only, root login disabled, `AllowUsers ubuntu`, `MaxAuthTries 3` | `/etc/ssh/sshd_config.d/00-hardening.conf` |

Because Docker publishes ports through iptables and bypasses `ufw`, the compose file never
publishes anything except Caddy's 80/443. Verified from outside: ports 5432, 8000, 3000 and 9119
are closed.

## 4. Cloud computing

- **IaaS compute:** one Lighthouse instance, managed with Docker Compose (`restart: unless-stopped`,
  memory limits per container, healthchecks gating start order).
- **Persistent storage:** Docker volumes `pg_data` (database) and `caddy_data` (certificates) on the
  Cloud SSD.
- **Backups and recovery:**
  - Daily logical dump at 03:17 via cron ([`deploy/backup.sh`](../deploy/backup.sh)), 7-day retention.
  - Lighthouse disk snapshots before risky changes (the console snapshot taken before the rebuild
    described in §8).
  - Restore: `gunzip -c backup.sql.gz | docker compose exec -T postgres psql -U legalyst legalyst`.
- **Monitoring:** Tencent console (CPU, memory, bandwidth, disk I/O), Docker healthchecks, and
  `GET /health/db` which runs `SELECT 1` against Postgres.
- **Capacity:** about 700 MB RAM used with the whole stack running, 2 GB swap, `vm.swappiness=10`.
- **Automation:** unattended security updates; [`deploy/migrate-from-supabase.sh`](../deploy/migrate-from-supabase.sh)
  migrated the previous Supabase data (53 obligations, 53 embedded regulation chunks, users,
  profiles, documents).

## 5. Artificial intelligence

| Piece | Implementation |
|---|---|
| Embeddings | Gemini `gemini-embedding-001`, 1536 dimensions, L2-normalised |
| Vector store | `pgvector` 0.8 on Postgres 16, `regulation_chunks.embedding vector(1536)` with an HNSW cosine index |
| Retrieval | Cosine similarity over regulation chunks, grounded checklist with a citation (`source_article`, `source_url`) on every obligation |
| Generation | Gemini chat/drafting models behind a configurable provider (`LLM_PROVIDER`) |
| Approach | Retrieval-augmented generation. No model is trained or fine-tuned. |

The AI service runs inside the FastAPI container and talks to the Google API over HTTPS. Vector
search happens locally in Postgres, so retrieval needs no outside service.

## 6. Delivery pipeline

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub
    participant CI as GitHub Actions
    participant VPS as Tencent VPS
    Dev->>GH: push / pull request
    GH->>CI: CI: ruff, pytest, eslint, vitest, next build, Playwright
    CI-->>GH: status checks
    Dev->>GH: merge to main
    CI->>VPS: rsync source over SSH (deploy workflow)
    CI->>VPS: docker compose up -d --build
    VPS->>VPS: Alembic migrations, healthchecks
    CI->>VPS: curl /health/db
```

CI is in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). The deploy workflow
([`deploy.yml`](../.github/workflows/deploy.yml)) needs three repository secrets (`VPS_HOST`,
`VPS_USER`, `VPS_SSH_KEY`) before it can run.

## 7. Operations runbook

```bash
ssh -i ~/.ssh/legalyst_vps ubuntu@legalyst.duckdns.org

cd ~/legalyst
docker compose -f docker-compose.prod.yml --env-file .env.prod ps          # status
docker compose -f docker-compose.prod.yml --env-file .env.prod logs -f backend
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build   # deploy
./deploy/backup.sh                                                          # manual backup
```

Secrets live only in `~/legalyst/.env.prod` on the server (mode 600, never in Git). Template:
[`deploy/.env.prod.example`](../deploy/.env.prod.example).

Demo checks:

```bash
curl -s https://legalyst.duckdns.org/health/db                   # app + database
curl -sI https://legalyst.duckdns.org | grep -i strict-transport # TLS + HSTS
nmap -Pn -p 22,80,443,5432,8000 legalyst.duckdns.org             # only 22/80/443 open
```

## 8. Security note: the inherited server

The VPS was reused from earlier projects. On inspection before deployment it turned out to be
compromised: an unknown scanner service and an unknown root service were running, port 9119 was
exposed to the internet, root had SSH keys that did not belong to us, and the cloud firewall allowed
all TCP ports. Tencent had already sent an abuse notice for outbound scanning. Response:

1. Contained the live server (stopped and quarantined the services, removed the foreign keys, closed
   ports, turned off password and root SSH).
2. Backed up only data and source code from the old projects, took a disk snapshot, and rotated every
   credential that had been stored on the box.
3. Reinstalled the operating system from scratch and rebuilt it hardened (section 3), instead of
   trusting an in-place cleanup.
4. Replaced the "allow all TCP" cloud firewall rule with a 22/80/443 allow-list.

## 9. Rubric mapping

| Rubric item | Evidence in this repository |
|---|---|
| Product implements computer networking (20%) | DNS, TLS and HTTPS, reverse proxy with path routing, two firewall layers, isolated Docker networks, SSH hardening, fail2ban (§3) |
| Product implements cloud computing (20%) | Tencent Lighthouse IaaS, containerised stack, persistent volumes, backups and snapshots, monitoring, CI/CD (§4, §6) |
| Product implements artificial intelligence (20%) | RAG with Gemini embeddings and pgvector HNSW retrieval, cited answers (§5) |
| Well-documented development process (20%) | Git history, this document, [`infra.md`](infra.md), [`schema.md`](schema.md), [`release-checklist.md`](release-checklist.md), runbook (§7) |
| Demo runs smoothly (5%) | Live HTTPS URL, health endpoints, healthchecks and restarts, daily backups |

## 10. Known limitations

- Single server: no autoscaling and no multi-zone failover. Recovery relies on backups and snapshots.
- DuckDNS is a free dynamic DNS service. A real domain plus Cloudflare would add CDN and DDoS
  protection.
- Snapshots are taken manually; only the database dump is scheduled.
- Document PDFs are generated and streamed by FastAPI (`/api/v1/documents/download/*`) instead of
  being stored in object storage.

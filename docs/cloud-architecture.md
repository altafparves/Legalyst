# Legalyst Cloud Architecture

Live at **https://legalyst.duckdns.org**

## 1. Summary

Legalyst runs as one Docker Compose stack on a single **Tencent Cloud Lighthouse** virtual server
(Ubuntu 22.04). Lighthouse is Tencent's lightweight IaaS product, comparable to **Amazon Lightsail**.
Everything the product needs runs on that server except the Google Gemini API.

| Concern | Choice | AWS analogue |
|---|---|---|
| Compute | Lighthouse VM + Docker Compose | EC2 / Lightsail |
| Storage | Cloud SSD, Docker volumes | EBS |
| DNS | DuckDNS `legalyst.duckdns.org` | Route 53 |
| TLS + reverse proxy | Caddy 2, automatic Let's Encrypt certificates | ALB + ACM |
| Database + vectors | PostgreSQL 16 + `pgvector` in a container | RDS for PostgreSQL |
| Backups | Scheduled `pg_dump` with retention, plus disk snapshots | RDS / EBS snapshots |
| Monitoring | Provider metrics, container healthchecks, `/health/db` | CloudWatch |
| CI/CD | GitHub Actions | CodePipeline |
| AI | Google Gemini API (embeddings and chat) | Bedrock |

## 2. Request flow

```mermaid
flowchart LR
    U["User browser"] -->|"DNS"| D["DuckDNS"]
    U -->|"HTTPS"| C["Caddy<br/>TLS and routing"]

    subgraph Docker["Docker Compose"]
        C -->|"pages"| FE["Next.js frontend"]
        C -->|"API"| BE["FastAPI backend"]
        BE -->|"SQLAlchemy"| PG[("PostgreSQL 16<br/>+ pgvector")]
    end

    BE -->|"HTTPS"| G["Google Gemini<br/>embeddings and chat"]
```

Only the reverse proxy is reachable from the internet. The frontend and backend talk to it over
the container network, and the database sits on an internal network with no public route.

## 3. Networking

| Layer | What it does |
|---|---|
| DNS | Dynamic DNS record points the hostname at the server |
| Transport security | TLS via Let's Encrypt, HSTS, HTTP to HTTPS redirect ([`deploy/Caddyfile`](../deploy/Caddyfile)) |
| Reverse proxy routing | API paths (`/api/v1`, `/auth`, `/health`, `/docs`) go to FastAPI, everything else to Next.js |
| Container networks | Public-facing services and the database are on separate networks ([`docker-compose.prod.yml`](../docker-compose.prod.yml)) |

## 4. Cloud computing

- **Compute:** one Lighthouse instance managed with Docker Compose, with restart policies, memory
  limits per container and healthchecks that gate start order.
- **Persistent storage:** Docker volumes for the database and TLS certificates.
- **Backups:** scheduled logical dumps with retention ([`deploy/backup.sh`](../deploy/backup.sh)) and
  disk snapshots before risky changes.
- **Monitoring:** provider metrics, container healthchecks, and `GET /health/db`, which runs
  `SELECT 1` against Postgres.

## 5. Artificial intelligence

| Piece | Implementation |
|---|---|
| Embeddings | Gemini `gemini-embedding-001`, 1536 dimensions, L2-normalised |
| Vector store | `pgvector` on Postgres 16, `regulation_chunks.embedding vector(1536)` with an HNSW cosine index |
| Retrieval | Cosine similarity over regulation chunks, with a citation (`source_article`, `source_url`) on every obligation |
| Generation | Gemini chat models behind a configurable provider (`LLM_PROVIDER`) |
| Approach | Retrieval-augmented generation. No model is trained or fine-tuned. |

The AI service runs inside the FastAPI container and calls the Google API over HTTPS. Vector search
runs locally in Postgres, so retrieval needs no outside service. Details: [`ai-stack.md`](ai-stack.md).

## 6. Delivery pipeline

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub
    participant CI as GitHub Actions
    participant S as Server
    Dev->>GH: push / pull request
    GH->>CI: lint, unit tests, build, end-to-end tests
    CI-->>GH: status checks
    Dev->>GH: merge to main
    CI->>S: deploy workflow
    S->>S: migrations and healthchecks
```

CI is defined in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) and deployment in
[`deploy.yml`](../.github/workflows/deploy.yml). Secrets live in the repository secret store and
in an environment file on the server, never in Git. Template:
[`deploy/.env.prod.example`](../deploy/.env.prod.example).

## 7. Known limitations

- Single server: no autoscaling and no multi-zone failover. Recovery relies on backups and snapshots.
- DuckDNS is a free dynamic DNS service. A real domain behind a CDN would add caching and DDoS protection.
- Snapshots are taken manually, only the database dump is scheduled.
- PDFs are generated and streamed by FastAPI (`/api/v1/documents/download/*`) instead of being stored
  in object storage.

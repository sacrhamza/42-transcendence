*This project has been created as part of the 42 curriculum by aelmsafe, ayadouay, oel-bann, hsacr.*

# SUF — Real-Time Community & Social Platform

---

## Table of Contents

- [Description](#description)
- [Team Information](#team-information)
- [Project Management](#project-management)
- [Technical Stack](#technical-stack)
- [Database Schema](#database-schema)
- [Features List](#features-list)
- [Modules](#modules)
- [Instructions](#instructions)
- [Individual Contributions](#individual-contributions)
- [Resources](#resources)

---

## Description

**SUF** is a full-stack, multi-user community discussion and real-time social web application built as part of the 42 `ft_transcendence` curriculum. Users can create and join topic-based communities, publish and vote on discussion posts, connect with peers, view profiles, and chat in real time over WebSockets — all served behind HTTPS with multi-language (EN/FR/AR) and full RTL support.

### Key Highlights
- **Microservice Backend Architecture:** Splits identity, authentication, user management, email verification, and WebSocket real-time messaging (`nestjs-backend`) from communities, posts, comments, voting, and peer REST APIs (`fastapi-backend`).
- **Authentication & Security:** Email/password authentication with verification and password recovery, 42 Intra OAuth 2.0, HttpOnly JWT access/refresh session rotation, magic-byte file upload validation, Docker secrets, and HTTPS termination via Nginx.
- **Real-Time Multi-User Experience:** Simultaneous user sessions powered by Socket.IO (`/api/ws/`) for live 1-on-1 messaging, unread message tracking, and instant friend online/offline presence updates.
- **Internationalization & Accessibility:** Complete UI and backend error/response translations in **English**, **French**, and **Arabic** (with automatic RTL layout mirroring), light/dark theme switching, and Privacy Policy / Terms of Service pages.
- **Containerized DevOps & Monitoring:** Single-command orchestration with Docker Compose, Prometheus metric exporters, provisioned Grafana dashboards, Alertmanager Discord alerts, CI linting/build checks, and centralized log collection.

---

## Team Information

| 42 Login | Role(s) | Responsibilities |
| :--- | :--- | :--- |
| **`aelmsafe`** | **Product Owner (PO)** & **Developer** | Defines product scope and prioritizes features; validates user flows; designed and implemented the FastAPI microservice (`communities`, `posts`, `comments`, `votes`, `friends`), FastAPI i18n, real-time presence & profile cards integration, and frontend/backend validation alignment. |
| **`hsacr`** | **Project Manager (PM)**, **Tech Lead / Architect** & **Developer** | Leads system architecture, repository/CI governance, and milestone tracking; built Docker Compose infrastructure, Nginx HTTPS gateway, PostgreSQL/Redis setup, `secret_forge`, Prometheus/Grafana/Alertmanager monitoring, ELK log pipeline, and GitHub Actions CI/CD. |
| **`ayadouay`** | **Developer** | Designed and implemented the NestJS microservice: email/password auth, 42 Intra OAuth 2.0, JWT cookie refresh rotation, email verification/reset flows, Prisma data access, user profile/avatar management, NestJS i18n, and Socket.IO chat/presence gateway. |
| **`oel-bann`** | **Developer** | Designed and built the Angular frontend architecture (`SUF`): routing, guards, home feed, communities & discussion views, comments/voting UI, friends views, responsive Tailwind design system, Privacy Policy / Terms of Service pages, and Angular `@ngx-translate` EN/FR/AR + RTL localization. |

---

## Project Management

- **Task Organization:** Work was divided vertically across four technical domains (Frontend, Auth/Chat NestJS service, Communities/Posts FastAPI service, and DevOps/Database infrastructure) and tracked via **Jira** boards and **GitHub Issues / Pull Requests**.
- **Version Control Workflow:** Dedicated feature branches (`frontend`, `feature/authentication`, `feature/communitiesAndPosts`, `devops`) integrated into `main` through reviewed Pull Requests and meaningful commit histories.
- **Communication & Automation:** Team coordination via **Discord**, reinforced with automated **Discord Notifications** from GitHub Actions CI (`.github/workflows/ci.yml`, `.github/workflows/discord-notif.yml`) and Prometheus Alertmanager (`alertmanager`).

---

## Technical Stack

| Layer | Technologies | Why Chosen |
| :--- | :--- | :--- |
| **Frontend** | **Angular 22**, **TypeScript 6**, **Tailwind CSS 4**, **RxJS 7.8**, **`@ngx-translate/core`**, **`socket.io-client` 4.8** | Angular provides strict modular architecture, standalone components, reactive forms/validators, route guards, and HTTP interceptors; Tailwind CSS + `@ngx-translate` enable rapid theming, multi-language switching, and RTL support. |
| **Backend 1 (Auth, Users & Real-Time)** | **NestJS 12**, **Prisma 7** (`@prisma/adapter-pg`), **Passport (`passport-42`)**, **Socket.IO**, **Nodemailer**, **`nestjs-i18n`**, **`class-validator`** | NestJS offers dependency injection, DTO validation pipes, Swagger/OpenAPI integration, Passport strategies, and native Socket.IO WebSocket gateways for real-time chat and peer presence. |
| **Backend 2 (Content & Social Graph)** | **FastAPI**, **SQLAlchemy 2**, **Pydantic**, **Uvicorn**, **PyJWT** | FastAPI excels at high-throughput REST endpoints with automatic OpenAPI docs, Pydantic request/response schemas, and clean SQLAlchemy ORM queries for nested UGC (communities, posts, comments, votes). |
| **Database & Cache** | **PostgreSQL 18**, **Redis 8** | PostgreSQL enforces strong relational integrity (check constraints, composite keys, cascade guarantees) across users, sessions, UGC, and conversations; Redis backs real-time presence tracking, token/verification state, and fast lookups. |
| **Gateway, DevOps & Observability** | **Docker & Docker Compose**, **Nginx 1.31**, **Prometheus + Exporters**, **Grafana**, **Alertmanager**, **Mailpit**, **GitHub Actions** | Nginx terminates HTTPS TLS, serves built Angular static assets/uploads, and routes `/api/*` and `/api/ws/` cleanly across microservices. Prometheus, exporters, Alertmanager, and Grafana provide full stack observability and alerting. |

> **Observability Note (ELK Stack):** The repository also provisions an internal Elasticsearch / Logstash / Kibana pipeline (`elastic`, `logstash`, `kibana`, `tokens-generator`, `dashboard_builder`) wired in `docker-compose.yml` for centralized Postgres/Nginx/Redis log ingestion. Because ILM retention/archiving policies are intentionally left out of scope here, ELK is **not claimed** in the Modules score below.

---

## Database Schema

PostgreSQL 18 initializes the relational schema via [`database/postgresql/docker-entrypoint.d/`](database/postgresql/docker-entrypoint.d/). Both NestJS (Prisma) and FastAPI (SQLAlchemy) operate against the same canonical schema.

```mermaid
erDiagram
    users ||--o| normal_users : "email auth"
    users ||--o| ft_users : "42 OAuth"
    users ||--o{ refresh_sessions : "owns"
    users ||--o{ peers : "fk_peer_id1 / fk_peer_id2"
    users ||--o{ peer_requests : "sender / recipient"
    users ||--o{ conversations : "fk_user_id1 / fk_user_id2"
    conversations ||--o{ messages : "contains"
    users ||--o{ messages : "sends"
    users ||--o{ community : "owns"
    users ||--o{ community_members : "joins"
    community ||--o{ community_members : "has"
    community ||--o{ discussion_posts : "hosts"
    users ||--o{ ugc : "authors"
    ugc ||--o| discussion_posts : "extends"
    ugc ||--o| comments : "extends"
    discussion_posts ||--o{ comments : "receives"
    users ||--o{ votes : "casts"
    ugc ||--o{ votes : "receives"
```

### Tables & Key Relationships

| Table | Key Columns & Types | Constraints & Relations |
| :--- | :--- | :--- |
| **`users`** | `id` (`BIGSERIAL PK`), `profile_image` (`TEXT`), `user_join_date` (`DATE`), `bio` (`TEXT`), `updated_date` (`DATE`), `deleted` (`BOOLEAN`) | Core identity entity referenced by auth, social, chat, and UGC tables. |
| **`normal_users`** | `fk_user_id` (`BIGINT UNIQUE`), `mail` (`VARCHAR(50) PK`), `passwd` (`VARCHAR(100)`), `username` (`VARCHAR(75) UNIQUE`) | Salted bcrypt credentials; `FK -> users(id)`. |
| **`ft_users`** | `fk_user_id` (`BIGINT UNIQUE`), `intra_id` (`BIGINT PK`), `username` (`VARCHAR(75) UNIQUE`) | 42 Intra OAuth mapping; `FK -> users(id)`. |
| **`refresh_sessions`** | `id` (`BIGSERIAL PK`), `fk_user_id` (`BIGINT`), `jti` (`VARCHAR(36) UNIQUE UUIDv7`), `token_hash` (`TEXT UNIQUE`), `created_at` (`TIMESTAMPTZ`), `expires_at` (`TIMESTAMPTZ`) | Rotating refresh token tracking; `FK -> users(id)`. |
| **`peers`** | `fk_peer_id1` (`BIGINT`), `fk_peer_id2` (`BIGINT`), `peers_at` (`TIMESTAMPTZ`) | Composite PK `(fk_peer_id1, fk_peer_id2)` with `CHECK (fk_peer_id1 < fk_peer_id2)`. |
| **`peer_requests`** | `fk_sender_id` (`BIGINT`), `fk_recipient_id` (`BIGINT`), `requested_at` (`TIMESTAMPTZ`) | Composite PK `(fk_sender_id, fk_recipient_id)`; `FK -> users(id)`. |
| **`conversations`** | `id` (`BIGSERIAL PK`), `fk_user_id1` (`BIGINT`), `fk_user_id2` (`BIGINT`), `created_at` (`TIMESTAMPTZ`) | Canonical pair constraint `CHECK (fk_user_id1 < fk_user_id2)` and `UNIQUE (fk_user_id1, fk_user_id2)`. |
| **`messages`** | `id` (`BIGSERIAL PK`), `fk_sender_id` (`BIGINT`), `fk_conversation_id` (`BIGINT`), `body` (`TEXT`), `created_at` (`TIMESTAMPTZ`) | Direct message history; `FK -> users(id)`, `FK -> conversations(id)`. |
| **`community`** | `id` (`BIGSERIAL PK`), `community_name` (`VARCHAR(100) UNIQUE`), `fk_owner_id` (`BIGINT`), `creation_date` (`DATE`), `description` (`TEXT`), `image` (`VARCHAR(256)`) | Community metadata & icon URI; `FK -> users(id)`. |
| **`community_members`** | `fk_user_id` (`BIGINT`), `fk_community_id` (`BIGINT`), `members_since` (`TIMESTAMPTZ`) | Composite PK `(fk_user_id, fk_community_id)`. |
| **`ugc`** | `id` (`BIGSERIAL PK`), `body` (`TEXT`), `fk_owner_id` (`BIGINT`), `edited` (`BOOLEAN`), `post_time` (`TIMESTAMPTZ`), `update_time` (`TIMESTAMPTZ`) | Base user-generated content table shared by posts, comments, and votes. |
| **`discussion_posts`** | `id` (`BIGSERIAL PK`), `title` (`TEXT`), `fk_community_id` (`BIGINT`), `fk_ugc_id` (`BIGINT UNIQUE`) | Post header inside a community linked 1:1 to `ugc`. |
| **`comments`** | `id` (`BIGSERIAL PK`), `fk_post_id` (`BIGINT`), `fk_ugc_id` (`BIGINT UNIQUE`) | Comments belonging to `discussion_posts` linked 1:1 to `ugc`. |
| **`votes`** | `fk_user_id` (`BIGINT`), `fk_ugc_id` (`BIGINT`), `up` (`BOOLEAN`), `vote_time` (`TIMESTAMPTZ`) | Composite PK `(fk_user_id, fk_ugc_id)` allowing up/down votes on any `ugc` item. |

---

## Features List

| Feature | Description | Contributor(s) |
| :--- | :--- | :--- |
| **Email Auth, Verification & Password Reset** | Registration, login, salted password hashing (`bcrypt`), tokenized email verification (`Mailpit` / `nodemailer`), password reset flow, and rotating HttpOnly JWT cookies with auto-refresh interceptor. | `ayadouay`, `oel-bann`, `aelmsafe` |
| **42 Intra OAuth 2.0** | One-click login/signup via 42 OAuth (`passport-42`), linking Intra profile data into `ft_users`. | `ayadouay`, `oel-bann` |
| **User Profiles & Avatar Upload** | Personal profile editing (username, bio), avatar image upload with client + magic-byte server validation and default fallback, public user profile route (`/profile/:id`), and friend avatar info modal (`UserProfileModal`). | `ayadouay`, `oel-bann`, `aelmsafe` |
| **Friends / Peers System & Presence** | Search users, send/accept/decline/cancel peer requests, remove friends, and view live online/offline status indicators synced via Socket.IO and Redis. | `ayadouay`, `aelmsafe`, `oel-bann` |
| **Real-Time 1v1 Chat** | Live direct messaging between users over Socket.IO (`/api/ws/`), persisted conversation history, unread message badges on sidebar & peer cards, and instant UI updates. | `ayadouay`, `oel-bann`, `aelmsafe` |
| **Communities Management** | Create/edit/delete communities with custom icon uploads, browse/search/paginate communities (`popular`, `created`, `subscribed`), and join/leave memberships. | `aelmsafe`, `oel-bann` |
| **Posts, Comments & Voting** | Latest feed and community-scoped discussion feeds, CRUD for posts and comments with `edited` indicators, and upvote/downvote toggles backed by the shared `ugc` and `votes` model. | `aelmsafe`, `oel-bann` |
| **Multi-Language (EN / FR / AR) & RTL** | Complete translations across Angular UI, NestJS DTO/auth responses, and FastAPI validation/HTTP errors (`lang` cookie), plus full Arabic RTL mirroring and light/dark theme switching. | `oel-bann`, `ayadouay`, `aelmsafe` |
| **Privacy Policy & Terms of Service** | Dedicated accessible `/privacy` and `/terms` pages linked directly from the application navigation/auth views with project-specific legal disclosures. | `oel-bann` |
| **HTTPS Gateway, Monitoring & CI/CD** | Self-signed TLS termination in Nginx, Docker secrets + `secret_forge`, Prometheus exporters (`nginx`, `postgres`, `redis`, `node`), Grafana dashboards, Alertmanager Discord alerts, and GitHub Actions linting/build pipeline. | `hsacr` |

---

## Modules

Minimum required score: **14 points** (Major = **2 pts**, Minor = **1 pt**). Optional bonus cap: **+5 pts**.

| Category | Module | Type | Points | Implementation & Justification | Contributor(s) |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Web** | Use a framework for both the frontend and backend | Major | **2** | **Angular 22** SPA paired with **NestJS 12** and **FastAPI** providing structured routing, DI, validation, and modular separation. | `oel-bann`, `ayadouay`, `aelmsafe` |
| **Web** | Implement real-time features using WebSockets | Major | **2** | **Socket.IO** gateway (`/api/ws/`) in NestJS + `ChatService` in Angular broadcasting live DMs, `online_friends`, `peer_online`/`peer_offline` events, and handling disconnections cleanly. | `ayadouay`, `oel-bann`, `aelmsafe` |
| **Web** | Allow users to interact with other users | Major | **2** | Complete **Chat** (`conversations`/`messages`), **Profile** (`/profile`, `/profile/:id`, `UserProfileModal`), and **Friends** (`peers`, `peer_requests`) workflows. | `ayadouay`, `aelmsafe`, `oel-bann` |
| **Web** | Use an ORM for the database | Minor | **1** | **Prisma 7** (`@prisma/adapter-pg`) in NestJS and **SQLAlchemy 2** in FastAPI for typed, parameterized database access. | `ayadouay`, `aelmsafe` |
| **Web** | Custom-made design system with reusable components | Minor | **1** | Tailwind CSS 4 styling, light/dark theme switcher, Font Awesome icons, and 10+ reusable components (`CommunityCard`, `CommunityList`, `CreateCommunityModal`, `PostCard`, `PostList`, `PostComments`, `PostCommentList`, `PostCommentCard`, `FriendCard`, `FriendsList`, `FriendsRequests`, `Chat`, `ChatMessage`, `UserProfileCard`, `UserProfileModal`, `LangSwitcher`, `ThemeSwitcher`, `NotifyMessage`, `Nav`, `Sidebar`). | `oel-bann`, `aelmsafe` |
| **Accessibility & i18n** | Support for multiple languages (at least 3) | Minor | **1** | Full **English**, **French**, and **Arabic** support across Angular (`@ngx-translate/core`), NestJS (`nestjs-i18n`), and FastAPI (`srcs/i18n`) synchronized via the `lang` cookie. | `oel-bann`, `ayadouay`, `aelmsafe` |
| **Accessibility & i18n** | Right-to-left (RTL) language support | Minor | **1** | Complete Arabic RTL mirroring (`dir="rtl"`, logical spacing/alignment rules, instant toggling via `LangSwitcher`). | `oel-bann` |
| **Accessibility & i18n** | Support for additional browsers | Minor | **1** | Tested and verified across **Google Chrome**, **Mozilla Firefox**, and **Microsoft Edge / Safari** with consistent responsive UI and WebSocket/HTTPS behavior *(local dev requires trusting the self-signed Nginx certificate per browser)*. | `oel-bann` |
| **User Management** | Standard user management and authentication | Major | **2** | Email/password signup + verification, profile editing, avatar upload with default fallback, profile pages, and peer management with live online status. | `ayadouay`, `oel-bann`, `aelmsafe` |
| **User Management** | Remote authentication with OAuth 2.0 | Minor | **1** | 42 Intra OAuth 2.0 integration (`passport-42`) provisioning `ft_users` accounts seamlessly. | `ayadouay` |
| **DevOps** | Monitoring system with Prometheus and Grafana | Major | **2** | **Prometheus** scraping authenticated exporters (`nginx`, `postgres`, `redis`, `node`) bootstrapped by `secret_forge`, alerting rules (`rule.yml`) via **Alertmanager** (Discord), and provisioned **Grafana** dashboards. | `hsacr` |
| **DevOps** | Backend as microservices | Major | **2** | Two decoupled domain services (`nestjs-backend` for Auth/Users/Chat/Presence and `fastapi-backend` for Communities/Posts/Comments/Votes/Friends) unified behind the Nginx HTTPS gateway. | `hsacr`, `ayadouay`, `aelmsafe` |
| **Modules of Choice** | Containerized Multi-Stack CI & DevOps Verification Pipeline *(Custom Minor)* | Minor | **1** | **GitHub Actions** + `docker-compose-ci.yml` orchestrator (`orch`) running `sqlfluff`, `ruff`, `shellcheck`, and `oxlint`, full stack builds, `tests` DevOps container checks, and Discord CI status alerts. | `hsacr` |

### Custom Module Justification — Automated Multi-Stack CI Pipeline (Minor, 1 pt)
- **Why we chose it:** With 4 active developers touching Angular, NestJS, FastAPI, PostgreSQL SQL schemas, Bash automation, and 15+ Docker services simultaneously, regressions and style/config drift across languages needed automated enforcement on every push and PR.
- **Technical challenges addressed:** Coordinates cross-language linting (`sqlfluff` for PostgreSQL, `ruff` for Python, `shellcheck` for Bash, `oxlint` for NestJS TypeScript) inside a uniform Docker-in-Docker orchestrator (`devops/ci-cd/`), automates secret/build provisioning (`orch build-all`), runs live integration probes against authenticated monitoring/data services (`--profile ci tests`), and reports pass/fail status directly to Discord.
- **Project value & scope justification:** Prevents broken commits from reaching `main`/`devops`, keeps multi-team contributions consistent without manual checks, and fits a **Minor module (1 pt)** cleanly as an engineering-automation pipeline layered onto the DevOps stack.

### Point Summary
- **Major Modules (6 × 2 pts):** `12 points`
- **Minor Modules (7 × 1 pt):** `7 points`
- **Total Claimed Score:** **`19 points`** (**14 mandatory points + 5 bonus points**)

---

## Instructions

### Prerequisites
- **Docker** & **Docker Compose** (v2+)
- **Bash** and **OpenSSL** (used by [`setup.sh`](setup.sh) to generate local service passwords and JWT secrets)
- Ports `8000` (HTTPS entrypoint), `9000`, `7800`, `9200`, `8080`, `8025`, `9125`, `7777` available locally (or configured in `.env`)

### Step-by-Step Setup & Execution

1. **Clone the repository:**
   ```bash
   git clone <repository-url> ft_transcendence
   cd ft_transcendence
   ```

2. **Initialize environment, secrets, and host bind directories:**
   ```bash
   ./setup.sh
   ```
   > This copies [`.env.example`](.env.example) to `.env`, creates local `./data`, `./logs`, `./web-config`, and `./secrets` directories with generated random credentials/JWT keys.
   > *(Optional — 42 OAuth / external alerts): populate `./secrets/42/intra_uid`, `./secrets/42/intra_secret`, and `./secrets/alertmanager/alert_discrod_webhook` if testing 42 OAuth or Discord webhook alerts, or use `./setup.sh --foreign` with Infisical credentials.*

3. **Build and launch the entire stack with a single command:**
   ```bash
   ./orch up_d
   ```

4. **Access the application:**
   - **Web App (HTTPS):** `https://localhost:8000` *(accept the local self-signed TLS certificate in your browser)*
   - **Mailpit UI (verification & reset emails in dev):** `http://127.0.0.1:8025`
   - **Grafana:** `https://grafana.localhost:8000`
   - **Prometheus:** `https://prometheus.localhost:8000`

5. **Stop / clean up:**
   ```bash
   ./orch down
   ```

---

## Individual Contributions

- **`aelmsafe` (PO & Developer)**
  - Designed and built the **FastAPI** backend (`crud`, `models`, `schemas`, `routers`, `dependencies`, `database`) covering Communities, Discussion Posts, Comments, Votes, and Friends endpoints.
  - Added FastAPI internationalization (`fr`/`ar`) synced via the `lang` cookie and hardened database/cleanup exception handling (`SQLAlchemyError`, global error handlers).
  - Implemented frontend user profile views (`/profile/:id`, `UserProfileCard`, `UserProfileModal`), wired global Socket.IO presence and unread message counters in `ChatService`, aligned frontend/backend validation rules across auth/profile/community modals, and resolved cross-service integration bugs.
  - *Challenge overcome:* Synchronizing validation constraints and multipart/base64 image handling consistently between Angular reactive forms, NestJS DTOs, FastAPI Pydantic schemas, and Nginx upload size limits.

- **`hsacr` (PM, Tech Lead & Developer)**
  - Architected the PostgreSQL 18 schema initialization scripts (`database/postgresql/docker-entrypoint.d/`), Docker Compose service graph, Nginx HTTPS gateway & route templates, Redis configuration, and `setup.sh` / `orch` tooling.
  - Implemented `secret_forge` for authenticated exporter endpoints, full Prometheus + Grafana + Alertmanager monitoring with provisioned dashboards (`nginx`, `postgres`, `redis`) and Discord alerting, plus the GitHub Actions CI pipeline (`ci.yml`, `docker-compose-ci.yml`).
  - *Challenge overcome:* Coordinating multi-container startup ordering, least-privilege file/secret permissions across non-root Alpine/distroless containers, and Nginx WebSocket + microservice routing under TLS.

- **`ayadouay` (Developer)**
  - Built the **NestJS** backend (`auth`, `users`, `chat`, `email-verification`, `mail`, `prisma`, `redis`, `guards`, `dto`).
  - Implemented email/password signup & verification, password reset, rotating JWT cookies, 42 Intra OAuth 2.0 (`passport-42`), profile/avatar uploads with `file-type` verification, `nestjs-i18n` (`en`/`fr`/`ar`), and the Socket.IO `/api/ws/` gateway for real-time messaging and Redis-backed peer presence.
  - *Challenge overcome:* Coordinating session security, cross-tab WebSocket presence tracking across multiple simultaneous users, and strict DTO validation alignment with the Angular frontend.

- **`oel-bann` (Developer)**
  - Architected the **Angular 22** (`SUF`) frontend application, routing guards (`authGuard`, `guestGuard`), and modular feature components for Home Feed, Communities, Posts, Comments, Friends, Profile, Auth, Privacy Policy, and Terms of Service.
  - Implemented Tailwind CSS 4 styling, responsive layouts, theme switcher, and full EN/FR/AR `@ngx-translate` localization with Arabic RTL layout mirroring.
  - *Challenge overcome:* Designing clean reactive state flows across nested post/comment/community components and maintaining layout fidelity across both LTR and RTL languages.

---

## Resources

### Technical References
- [Angular Documentation](https://angular.dev/) & [ngx-translate](https://ngx-translate.org/)
- [NestJS Documentation](https://docs.nestjs.com/), [Prisma Documentation](https://www.prisma.io/docs), & [Socket.IO Documentation](https://socket.io/docs/v4/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/), [SQLAlchemy Documentation](https://docs.sqlalchemy.org/), & [Pydantic Documentation](https://docs.pydantic.dev/)
- [PostgreSQL 18 Documentation](https://www.postgresql.org/docs/), [Redis Documentation](https://redis.io/docs/), & [Nginx Documentation](https://nginx.org/en/docs/)
- [Prometheus](https://prometheus.io/docs/) & [Grafana Documentation](https://grafana.com/docs/)

### AI Usage Disclosure
AI tools were used responsibly during development to support — never replace — team engineering and code review:
- **Internationalization (`i18n`):** Drafting and verifying French (`fr`) and Arabic (`ar`) translation dictionaries across Angular, NestJS, and FastAPI while checking key parity against English (`en`).
- **Documentation:** Structuring and polishing API notes, architecture guides, and this `README.md` against project requirements.
- **Coding Assistance & Repetitive Tasks:** Assisting with boilerplate validation schemas, repetitive test/template refactoring, debugging integration edge cases, and reviewing error handling across services. All AI-assisted output was reviewed, tested, and understood by the team.

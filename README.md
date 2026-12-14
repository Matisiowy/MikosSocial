<div align="center">

<img src="assets/mikossocial.svg" width="110" alt="MikosSocial Logo">

# MikosSocial

**Connect freely. Share your world.**

A modern, open-source social networking platform built for independent communities.

[![License](https://img.shields.io/badge/license-AGPL--3.0-7367f0?style=for-the-badge)](LICENSE)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react)](https://react.dev)
[![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Status](https://img.shields.io/badge/status-pre--alpha-7367f0?style=for-the-badge)](#project-status)

[![GitHub Actions](https://img.shields.io/badge/GitHub-Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](https://github.com/Matisiowy/MikosSocial/actions)
[![GitHub stars](https://img.shields.io/github/stars/Matisiowy/MikosSocial?style=flat-square)](https://github.com/Matisiowy/MikosSocial/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/Matisiowy/MikosSocial?style=flat-square)](https://github.com/Matisiowy/MikosSocial/issues)

[**MikosChat**](https://chat.mikrusmusic.pl) |
[Desktop](https://github.com/Matisiowy/MikosChat-Desktop) |
[Messaging Server](https://github.com/Matisiowy/MikosChat-Server) |
[Report a bug](https://github.com/Matisiowy/MikosSocial/issues)

</div>

---

## About

MikosSocial is an open-source, self-hosted social networking platform
and part of the Mikos ecosystem.

Designed around meaningful connections, independent infrastructure
and user-controlled privacy, MikosSocial aims to bring people,
communities, conversations and shared experiences together.

The platform is designed to work alongside MikosChat, providing
an integrated social and messaging experience without relying
on centralized commercial social networking services.

## Features

The following features represent the planned platform capabilities.

### Social networking

- Personalized news feed
- Chronological timeline
- Text, image and video posts
- Comments and nested replies
- Emoji reactions
- Post sharing and reposting
- Saved posts
- User mentions and hashtags
- User discovery and search

### Profiles and connections

- Customizable user profiles
- Profile pictures and cover photos
- User biographies
- Friend requests and friend management
- Following and followers
- Online presence
- Profile activity timeline
- User blocking
- Profile visibility controls

### Communities

- Public and private groups
- Community discussions
- Public pages
- Events and invitations
- Group roles and permissions
- Community administration
- Content moderation

### Communication

- Unified Mikos account
- MikosChat integration
- Floating conversation windows
- Real-time notifications
- Online contacts
- Direct and group messaging through MikosChat
- Voice and video call integration

### Experience

- Modern responsive interface
- Dark and light themes
- Mobile-friendly navigation
- Accessible interface components
- Infinite scrolling
- Progressive Web App support
- Real-time synchronization
- Independent self-hosted infrastructure

### Privacy and moderation

- Post visibility controls
- Profile privacy settings
- User blocking and muting
- Content reporting
- Administrative moderation tools
- Account data export
- Account deletion
- Session and device management

## Technology stack

The planned technology stack follows the existing Mikos ecosystem.

<div align="center">

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black)

</div>

| Technology | Purpose |
| :--- | :--- |
| React | Component-based user interface |
| TypeScript | Type-safe application development |
| Vite | Development server and production bundling |
| Tailwind CSS | Responsive styling |
| Zustand | Client-side application state |
| TanStack Query | Server state and caching |
| Axios | HTTP API integration |
| NestJS | Modular backend architecture |
| Node.js | Application runtime |
| PostgreSQL | Persistent relational data |
| Prisma | Database access and migrations |
| Redis | Caching and real-time coordination |
| Socket.IO | Real-time communication |
| Docker | Containerized deployment |
| GitHub Actions | Continuous integration and delivery |
| Proxmox VE | Self-hosted infrastructure |

## Architecture

The following diagram describes the target architecture.

```mermaid
flowchart TD
    Browser[Web Browser]
    Mobile[Mobile Browser]

    Browser --> UI[MikosSocial Web]
    Mobile --> UI

    UI --> State[Zustand]
    UI --> Query[TanStack Query]
    Query --> HTTP[REST API]
    UI --> Socket[Socket.IO Client]

    HTTP <--> Proxy[Reverse Proxy]
    Socket <--> Proxy

    Proxy <--> API[MikosSocial Server]

    API --> DB[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> Storage[Media Storage]

    API <--> Identity[Mikos Identity Integration]
    Identity <--> Chat[MikosChat Server]

    UI -. Messaging Integration .-> Chat
    Chat -. Media Sessions .-> RTC[MikosRTC / LiveKit]
```

MikosSocial is designed as an independent service with its own
database, media storage and application lifecycle.

Integration with MikosChat will provide shared identity and
communication features without directly sharing database credentials
or authentication secrets between services.

## Getting started

### Requirements

- Node.js 24
- npm 11 or newer
- PostgreSQL 15 or newer
- Redis 7 or newer
- Git

### Clone the repository

```bash
git clone https://github.com/Matisiowy/MikosSocial.git
cd MikosSocial
```

> [!IMPORTANT]
> MikosSocial is currently in pre-alpha development.
> Application scaffolding, environment configuration and database
> migrations are still being prepared.
> Complete installation instructions will be provided with the
> first runnable development release.

## Production deployment

MikosSocial is intended to support both native Linux deployments
and containerized environments.

The planned production environment includes:

- A dedicated application service
- PostgreSQL and Redis
- Persistent media storage
- HTTPS reverse proxy
- Automated database migrations
- Versioned application releases
- Health checks and service monitoring
- Automated backups
- Deployment rollback procedures

The planned public deployment is:

**https://social.mikrusmusic.pl**

The public service is not yet available.

## Docker

Docker support is planned for both development and production.

The intended containerized environment will include the frontend,
backend, PostgreSQL and Redis, with persistent volumes for database
and media storage.

Dockerfiles and Compose configurations will be introduced during
the infrastructure development phase.

## Project structure

Planned monorepo structure:

```text
MikosSocial/
├── .github/
│   └── workflows/       CI/CD and repository automation
├── apps/
│   ├── server/          NestJS backend
│   │   ├── prisma/      Database schema and migrations
│   │   └── src/         Application modules
│   └── web/             React frontend
│       ├── public/      Static assets
│       └── src/
│           ├── api/         REST and WebSocket clients
│           ├── components/  Reusable UI components
│           ├── hooks/       Application logic
│           ├── pages/       Application views
│           ├── stores/      Client state
│           ├── types/       TypeScript definitions
│           └── utils/       Shared utilities
├── assets/              Project branding
├── packages/
│   └── shared/          Shared types and contracts
├── docs/                Technical documentation
├── scripts/             Development and deployment utilities
├── package.json         npm workspaces
├── README.md
└── LICENSE
```

## Authentication and security

MikosSocial aims to provide secure authentication through
integration with the Mikos identity ecosystem.

The planned security architecture includes:

- Short-lived access tokens
- Secure browser sessions
- Refresh token rotation
- HttpOnly authentication cookies
- Explicit trusted origins
- Role-based access control
- Request validation and rate limiting
- Authenticated private media access
- Secure file upload validation
- Session revocation
- Audit logging for administrative operations

Production deployments must use HTTPS and securely managed secrets.

Private content must be protected by server-side authorization,
not merely hidden by the user interface.

End-to-end encryption is not currently available.

## Roadmap

### v0.1.0 - Foundation

- [ ] Monorepo and workspace configuration
- [ ] NestJS backend foundation
- [ ] React frontend foundation
- [ ] PostgreSQL and Prisma integration
- [ ] Redis integration
- [ ] Authentication and session management
- [ ] Shared identity integration
- [ ] Application layout and navigation
- [ ] Automated testing
- [ ] CI/CD pipelines

### v0.2.0 - Social Feed

- [ ] News feed
- [ ] Text posts
- [ ] Image and video uploads
- [ ] Post editing and deletion
- [ ] Comments and nested replies
- [ ] Emoji reactions
- [ ] Post sharing
- [ ] Saved posts
- [ ] Hashtags and mentions
- [ ] Post visibility controls

### v0.3.0 - Profiles and Connections

- [ ] User profiles
- [ ] Profile pictures and cover photos
- [ ] Friend requests
- [ ] Friends and followers
- [ ] User search and discovery
- [ ] Online presence
- [ ] Profile privacy controls
- [ ] Real-time notifications

### v0.4.0 - Communities

- [ ] Public and private groups
- [ ] Group discussions
- [ ] Group administration
- [ ] Public pages
- [ ] Events and invitations
- [ ] Community moderation
- [ ] Community discovery

### v0.5.0 - MikosChat Integration

- [ ] Unified account experience
- [ ] Integrated contacts sidebar
- [ ] Floating chat windows
- [ ] Real-time messaging integration
- [ ] Conversation notifications
- [ ] Voice call integration
- [ ] Video call integration
- [ ] Screen sharing integration

### v0.6.0 - Privacy and Administration

- [ ] Content reporting
- [ ] Administration dashboard
- [ ] Moderation workflows
- [ ] Administrative audit logs
- [ ] Account data export
- [ ] Account deletion
- [ ] Session and device management
- [ ] Privacy improvements

### v0.7.0 - Experience and Performance

- [ ] Progressive Web App
- [ ] Mobile interface improvements
- [ ] Accessibility improvements
- [ ] Virtualized feed rendering
- [ ] Media optimization
- [ ] Database query optimization
- [ ] Improved caching
- [ ] Internationalization

### v1.0.0 - Stable Release

- [ ] Production security review
- [ ] Comprehensive integration tests
- [ ] Load and performance testing
- [ ] Backup and recovery validation
- [ ] Stable API contracts
- [ ] Complete self-hosting documentation
- [ ] Production-ready Docker deployment

## Ecosystem

| Repository | Description |
| :--- | :--- |
| [MikosSocial](https://github.com/Matisiowy/MikosSocial) | Social networking platform |
| [MikosChat Web](https://github.com/Matisiowy/MikosChat-Web) | Browser-based messaging client |
| [MikosChat Desktop](https://github.com/Matisiowy/MikosChat-Desktop) | Native desktop messaging experience |
| [MikosChat Server](https://github.com/Matisiowy/MikosChat-Server) | Real-time messaging backend |

## Contributing

We welcome contributions, bug reports and suggestions.

Please use GitHub Issues to report bugs, discuss features
and propose improvements.

Detailed contribution guidelines will be introduced as the
project development progresses.

## Project status

> [!NOTE]
> MikosSocial is currently in pre-alpha and under active development.
> Features, architecture, APIs and deployment requirements may change.
> The project is not yet ready for production use.

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).

---

<div align="center">

**MikosSocial**

Open connections. Independent communities.

Part of the Mikos ecosystem.

Developed by [Matisiowy](https://github.com/Matisiowy)

Copyright © 2026 MikosSocial contributors.

</div>

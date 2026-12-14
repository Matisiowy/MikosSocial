# Mikos Ecosystem Architecture

Status: Proposed

## Service ownership

| Resource | Authoritative service |
| --- | --- |
| User identity | MikosChat / future Mikos Identity |
| Credentials | Identity provider |
| Authentication sessions | Identity provider and application sessions |
| Display name | MikosChat |
| Avatar | MikosChat |
| Bio | MikosChat |
| Friendships | MikosChat |
| Blocks | MikosChat |
| Presence | MikosChat |
| Conversations | MikosChat |
| Messages | MikosChat |
| Message attachments | MikosChat |
| Cover photos | MikosSocial |
| Extended social profile | MikosSocial |
| Posts and comments | MikosSocial |
| Stories | MikosSocial |
| Communities | MikosSocial |
| Followers | MikosSocial |

## Infrastructure

- MikosChat: Proxmox LXC 190
- MikosSocial: Proxmox LXC 192
- Independent PostgreSQL databases
- Independent Redis instances
- HTTPS reverse proxy

## Identity

Applications will use a shared identity provider based
on OpenID Connect.

Existing accounts must be linked through explicit proof
of ownership of both accounts.

Identity mappings use immutable issuer and subject identifiers.

Email addresses and usernames are not trusted as account
linking identifiers.

## Security boundaries

- No shared password databases.
- No copying password hashes between services.
- No shared JWT signing secrets.
- No direct cross-service database access.
- No automatic account merging based on email.
- No authentication tokens in browser localStorage.
- Application-specific token audiences.
- Explicit authorization checks for protected resources.
- Fail closed when required privacy checks are unavailable.

## Messaging integration

MikosSocial will embed reusable MikosChat client components.

The embedded messenger will support:

- Conversation dropdown
- Floating chat windows
- Multiple simultaneous conversations
- Minimized conversation bubbles
- Message history
- Real-time messages
- Typing indicators
- Read receipts
- Reactions and attachments
- Shared online presence

MikosChat remains available as a standalone application.

All messaging operations use the existing MikosChat backend.

## Migration strategy

1. Audit existing authentication and API contracts.
2. Select and configure the identity provider.
3. Introduce stable external identity mappings.
4. Implement secure account linking.
5. Integrate shared authentication.
6. Replace local friendship queries with authoritative API calls.
7. Integrate embedded messaging.
8. Test privacy, revocation and account isolation.
9. Retire redundant local functionality after verification.

Existing accounts and data must be preserved during migration.

# Project structure

[REST endpoints](API_ENDPOINTS.md) · [Chat Socket.IO events](WEBSOCKET_FOR_CHAT_EVENTS.md) · [Peer presence events](WEBSOCKET_FOR_PEERS_EVENTS.md)

Complete NestJS project tree, excluding node_modules, dist, generated Prisma files and temporary artifacts. Descriptions refer to the current files; placeholders are not implemented features.

```text
backend/nestjs-backend/
├── .dockerignore                         # Docker build exclusions
├── .env                                  # Local environment; values omitted
├── .gitignore                            # Git exclusions
├── .oxlintrc.json                        # Lint configuration
├── .prettierrc                           # Formatting configuration
├── Dockerfile                            # Build and start the Nest container
├── README.md                             # Original package readme
├── package.json                          # Dependencies and npm commands
├── package-lock.json                     # Locked npm dependency versions
├── skills-lock.json                      # Agent skill dependency lock
├── nest-cli.json                         # Nest CLI/compiler settings
├── tsconfig.json                         # TypeScript and ESM settings
├── tsconfig.build.json                   # Application build scope
├── jest.config.ts                        # Jest/ts-jest configuration
├── prisma7.config.ts                     # Prisma CLI configuration
├── prisma/                               # Database model definitions
│   └── schema.prisma                     # Tables, relations and client generator
├── docs/                                 # Team integration reference
│   ├── API_ENDPOINTS.md                  # REST inputs, outputs and errors
│   ├── WEBSOCKET_FOR_CHAT_EVENTS.md      # Socket.IO contracts and connection example
│   ├── WEBSOCKET_FOR_PEERS_EVENTS.md     # Peer presence lifecycle and frontend example
│   └── PROJECT_STRUCTURE.md              # This file
├── src/                                  # Application source
│   ├── main.ts                           # Bootstrap, cookies, CORS, public uploads and Swagger
│   ├── app.module.ts                     # Root module and shared configuration
│   ├── auth/                             # Authentication and login sessions
│   │   ├── auth.module.ts                # Register authentication dependencies
│   │   ├── auth.controller.ts            # Auth HTTP routes and cookies
│   │   ├── auth.service.ts               # Registration/login/OAuth/reset operations
│   │   ├── SessionService/               # Refresh-session persistence
│   │   │   └── session.service.ts        # Create, find, rotate and delete sessions
│   │   ├── custom-func/                  # Extra registration validation
│   │   │   └── lib.ts                    # Reject passwords containing the username
│   │   └── strategy/                     # Provider authentication
│   │       └── fortytow.strategy.ts      # Passport 42 configuration/profile mapping
│   ├── chat/                             # Private one-to-one chat
│   │   ├── chat.module.ts                # Register chat dependencies
│   │   ├── chat.controller.ts            # Conversation list and message history
│   │   ├── chat.gateway.ts               # Socket.IO auth, events and disconnection
│   │   └── chat.service.ts               # Receiver checks, conversations and messages
│   ├── common/                           # Shared upload configuration and types
│   │   ├── config/                       # Upload middleware settings
│   │   │   └── avatar-upload.config.ts   # Memory storage, MIME allowlist and 2 MiB limit
│   │   └── types/                        # Request/response shapes
│   │       ├── auth-request.type.ts      # HTTP request with authenticated user
│   │       ├── auth-fortytow.type.ts     # HTTP request with a 42 profile
│   │       ├── conversation-response.type.ts # Conversation, participant and preview
│   │       ├── message-response.type.ts  # History message shape
│   │       ├── profile-response.type.ts  # Profile including image path and bio
│   │       ├── search-user-response.type.ts # Search result shape
│   │       └── message-history-response.type.ts # Cursor page shape
│   ├── dto/                              # Validated inputs and internal data shapes
│   │   ├── RegisterDto.ts                # Registration input
│   │   ├── VerifyEmailDto.ts             # Verification token input
│   │   ├── LogingDto.ts                  # Login input; class name is LoginDto
│   │   ├── ForgotPasswordDto.ts          # Password-reset email input
│   │   ├── ResetPasswordDto.ts           # Token and replacement password
│   │   ├── send-message.dto.ts           # Receiver ID and message validation
│   │   ├── CreateUserDataDto.ts          # Internal normal-account creation data
│   │   ├── update-profile.dto.ts         # Optional username and bio input
│   │   ├── change-password.dto.ts        # Current and replacement passwords
│   │   ├── serchUser.dto.ts              # Required username search input
│   │   └── forytowuserdto.ts             # Internal 42 profile data
│   ├── email-verification/               # Registration/reset token operations
│   │   ├── email-verification.module.ts  # Register verification dependencies
│   │   └── email-verification.service.ts # Create and consume expiring tokens
│   ├── guards/                           # Request/event authentication checks
│   │   ├── authentication.guard.ts       # Verify HTTP access cookie
│   │   └── ws-authentication.guard.ts    # Check authenticated socket expiration
│   ├── health/                           # Dependency readiness
│   │   ├── health.module.ts              # Register health dependencies
│   │   ├── health.controller.ts          # Public GET /health
│   │   └── health.service.ts             # PostgreSQL SELECT 1 and Redis PING
│   ├── mail/                             # Application email delivery
│   │   ├── mail.module.ts                # Export mail service
│   │   └── mail.service.ts               # Verification, welcome, reset/failure emails
│   ├── prisma/                           # Database connection
│   │   ├── prisma.module.ts              # Export database service
│   │   └── prisma.service.ts             # Prisma client and connection lifecycle
│   ├── redis/                            # Temporary token storage and caches
│   │   ├── redis.module.ts               # Export Redis service
│   │   └── redis.service.ts              # Redis connection and key helpers
│   ├── Secrets/                          # Runtime configuration access
│   │   ├── secrets.module.ts             # Export secrets service
│   │   ├── secrets.service.ts            # Read environment and Docker secret files
│   │   └── test.ts                       # Standalone memory-store example
│   └── users/                            # Profiles, search, avatars and account persistence
│       ├── user.module.ts                # Register user dependencies
│       ├── user.controller.ts            # Profile, search, avatar, password and deletion routes
│       └── user.service.ts               # User persistence, image storage and cleanup
├── tests/                                # Test-directory scaffold
│   └── your_tests                        # Placeholder, not an executable test suite
├── tools/                                # Container/startup support
│   ├── docker-entrypoint.sh              # Database introspection before Nest start
│   └── dynamicimportenv.ts               # Placeholder class
└── testfile.ts                           # Standalone SMTP experiment; not a test suite
```

Avatar files are created at runtime under `UPLOAD_DIR` (default `./uploads`); this directory is not source code. Deployments must provide writable persistent storage shared by instances that serve `/uploads`. The application does not configure Docker volumes.

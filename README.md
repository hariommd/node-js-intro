# AI Lab Console (Node.js + Express + MongoDB + React/Vite)

Role-based dashboard and REST API prepared for hosting LLM & AI demo projects on a single EC2 instance.

## Project Structure

```text
node-js-intro/
├── src/                          # Express 5 + Mongoose 9 backend API
│   ├── config/
│   │   └── db.js                 # Connects to MongoDB using Mongoose
│   ├── models/
│   │   ├── session.model.js      # Active auth sessions (hashed token, TTL, UA, IP)
│   │   └── user.model.js         # User schema (bcrypt password + user/admin role)
│   ├── controllers/
│   │   ├── admin.controller.js   # Admin overview, users & active session control
│   │   ├── auth.controller.js    # Register, login, logout, current-user
│   │   └── user.controller.js    # Admin-only user CRUD
│   ├── routes/
│   │   ├── admin.routes.js       # /api/admin/* (requireAuth + requireRole("admin"))
│   │   ├── auth.routes.js        # /api/auth/*
│   │   └── user.routes.js        # /api/users/* (requireAuth + requireRole("admin"))
│   ├── middleware/
│   │   ├── auth.middleware.js    # Bearer session auth & role guard
│   │   └── error.middleware.js   # 404 & centralized API error handling
│   ├── utils/
│   │   └── token.js              # Session token generation & SHA-256 hashing
│   ├── app.js                    # Express middleware, API routes & optional SPA static serve
│   └── index.js                  # Entry point: loads .env, connects DB, starts server
├── scripts/
│   └── promote-admin.js          # Safely promotes an existing user to admin
├── frontend/                     # React + Vite + TypeScript + Tailwind CSS v4
│   ├── vite.config.ts            # Dev proxy (/api & /health -> http://localhost:3000)
│   └── src/
│       ├── context/AuthContext.tsx
│       ├── components/guards/    # GuestRoute, ProtectedRoute, AdminRoute (/admin/*)
│       ├── components/layout/    # AppShell, AuthLayout
│       ├── components/ui/        # ConfirmDialog (<dialog>), FormField, Badge, Button
│       ├── pages/                # Login, Register, Dashboard, NotFound
│       └── pages/admin/          # Overview, Active Sessions, Users & Roles, Admin 404
└── package.json
```

## Setup & Local Development

1. Install backend dependencies (root) and frontend dependencies:
   ```bash
   npm install
   npm install --prefix frontend
   ```
2. Ensure `.env` has your `MONGODB_URI` (optional: `PORT`, `MONGODB_DB_NAME`).
3. Start backend and frontend in separate terminals:
   ```bash
   # Terminal 1 (API on http://localhost:3000)
   npm run dev

   # Terminal 2 (React + Vite on http://localhost:5173, proxies /api -> :3000)
   npm run frontend:dev
   ```

## Creating Your First Admin Account

Public registration (`/api/auth/register`) always creates accounts with `role: "user"` and ignores any `role` field sent by the client.

1. Register an account in the UI at `/register`.
2. Promote that account from the terminal (local or EC2):
   ```bash
   npm run promote-admin -- you@example.com
   ```
3. Refresh the page or sign in again to access `/admin`.

## Frontend Routes

| Route | Access | Description |
| :--- | :--- | :--- |
| `/login` | Guest only | Sign in with email and password |
| `/register` | Guest only | Register a new `user` account |
| `/dashboard` | Authenticated (`user`, `admin`) | Account info, current session details & AI demo slots |
| `/rag` | Authenticated (`user`, `admin`) | Upload PDFs (< 1 MB), manage documents & ask grounded RAG questions |
| `/admin` | `admin` only | Overview metrics and recent active sessions |
| `/admin/sessions` | `admin` only | View all currently logged-in users and end single or all sessions |
| `/admin/users` | `admin` only | Manage users, promote/demote roles, end sessions, delete users |
| `/admin/*` | `admin` only | Protected admin 404 fallback |

Non-admin users navigating to `/admin` or any `/admin/*` route see a **403 Access Restricted** screen, and every `/api/admin/*` endpoint enforces `403 Forbidden` on the server.

## API Endpoints

### Public / Auth
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register a new user (`role` is always `user`) |
| `POST` | `/api/auth/login` | Public | Login and create a MongoDB session |
| `POST` | `/api/auth/logout` | Bearer | Revoke current session |
| `GET` | `/api/auth/me` | Bearer | Return current user and active session metadata |

### RAG Documents (Authenticated: `Bearer` token, scoped per user)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/rag/status` | Max upload size (< 1 MB), storage backend, and LLM/embedding provider status |
| `GET` | `/api/rag/documents` | List the current user's uploaded PDF metadata |
| `POST` | `/api/rag/documents` | Upload a PDF (`multipart/form-data`, field `file`, strictly `< 1 MB`), extract text, chunk & index |
| `GET` | `/api/rag/documents/:id/file` | Download the original uploaded PDF (owner only) |
| `DELETE` | `/api/rag/documents/:id` | Delete a document and all of its indexed chunks |
| `POST` | `/api/rag/ask` | Retrieve relevant chunks (`documentIds` optional) and generate a cited LLM answer |

> Raw PDFs (< 1 MB) are currently stored in MongoDB (`fileData`, `select: false`) while S3 integration is skipped. Copy any one LLM provider block from `.env.example` into `.env` (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `OLLAMA_BASE_URL`) and restart the server to enable LLM-generated answers. Without an LLM key, uploads and keyword (BM25) excerpt retrieval still work.

### Admin Only (`/api/admin/*` & `/api/users/*`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | User, admin, online user, and active session counts |
| `GET` | `/api/admin/sessions` | All active non-expired sessions with user, client UA & IP |
| `DELETE` | `/api/admin/sessions/:sessionId` | Immediately revoke a single session |
| `DELETE` | `/api/admin/users/:userId/sessions` | Immediately revoke all sessions for a user |
| `GET` | `/api/admin/users` | All users with `activeSessions` count and `isOnline` flag |
| `PATCH` | `/api/admin/users/:id/role` | Update user role (`user` or `admin`) |
| `DELETE` | `/api/admin/users/:id` | Delete a user and revoke all their sessions |
| `*` | `/api/users` | Admin-only user CRUD endpoints |

> Passwords are hashed with `bcrypt` and never returned. Session tokens are random 32-byte values stored as SHA-256 hashes (`tokenHash` is stripped from JSON responses) with a 7-day TTL index.

## Production Build & EC2 Deployment

Build the frontend into `frontend/dist/`:
```bash
npm run build
```

- **Option A — Express serves `frontend/dist` directly (zero Nginx):** Once `frontend/dist/index.html` exists, `src/app.js` automatically serves the static app and falls back non-`/api` GET requests to `index.html`.
- **Option B — Recommended on EC2 (Nginx + Node):** Serve `frontend/dist` from Nginx and reverse-proxy `/api/` and `/health` to `http://127.0.0.1:3000`. Include `proxy_buffering off;` on `location /api/` when adding streaming LLM endpoints.
  ```nginx
  location /api/ {
      proxy_pass http://127.0.0.1:3000;
      proxy_http_version 1.1;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;
      proxy_buffering off;
  }

  location = /health {
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $host;
  }

  location / {
      try_files $uri $uri/ /index.html;
  }
  ```

# User CRUD API (Node.js + Express + MongoDB)

A beginner-friendly REST API for managing users with full CRUD operations (`Create`, `Read`, `Update`, `Delete`).

## Project Structure

```text
node-js-intro/
├── src/
│   ├── config/
│   │   └── db.js                 # Connects to MongoDB using Mongoose
│   ├── models/
│   │   ├── session.model.js      # Active auth session schema (hashed token + TTL)
│   │   └── user.model.js         # User schema, bcrypt hashing & validation rules
│   ├── controllers/
│   │   ├── auth.controller.js    # Register, login, logout, and current-user logic
│   │   └── user.controller.js    # Business logic for CRUD operations
│   ├── routes/
│   │   ├── auth.routes.js        # Defines /api/auth endpoints
│   │   └── user.routes.js        # Defines /api/users endpoints
│   ├── middleware/
│   │   ├── auth.middleware.js    # Verifies Bearer session tokens
│   │   └── error.middleware.js   # Handles 404s and API errors
│   ├── utils/
│   │   └── token.js              # Session token generation & SHA-256 hashing
│   ├── app.js                    # Configures Express middleware & routes
│   └── index.js                  # Entry point: loads env, connects DB, starts server

└── package.json
```

**Request flow:** `src/index.js` -> `src/app.js` -> `routes/` -> `controllers/` -> `models/` -> MongoDB (errors go to `middleware/error.middleware.js`).

## Setup & Running

1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure `atlas-credentials.env` has your `MONGODB_URI` (see `.env.example`).
   - Optional: set `PORT` (defaults to `3000`) and `MONGODB_DB_NAME` (defaults to `node_js_intro`).
3. Start the server:
   - Development (auto-restarts on save): `npm run dev`
   - Normal run: `npm start`

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Check if the API is running |
| `POST` | `/api/auth/register` | Register a new user and return a session token |
| `POST` | `/api/auth/login` | Authenticate with email/password and return a session token |
| `POST` | `/api/auth/logout` | Revoke the current Bearer token (requires auth) |
| `GET` | `/api/auth/me` | Get the currently authenticated user (requires auth) |
| `POST` | `/api/users` | Create a new user |
| `GET` | `/api/users` | Get all users (requires auth) |
| `GET` | `/api/users/:id` | Get a single user by ID |
| `PUT` | `/api/users/:id` | Update a user by ID |
| `PATCH` | `/api/users/:id` | Partially update a user by ID |
| `DELETE` | `/api/users/:id` | Delete a user by ID |

### User Fields

- `name` (string, required, 2-100 chars)
- `email` (string, required, unique, valid email)
- `age` (number, required, 0-150)
- `password` (string, required, 6+ chars, max 72 bytes; hashed with `bcrypt` and never returned in API responses)

> **Note:** Passwords are hashed with `bcrypt` before saving. Session tokens are random 32-byte values stored as SHA-256 hashes in MongoDB (7-day TTL) so `POST /api/auth/logout` immediately revokes the token.

## Quick `curl` Examples

```bash
# Register a user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Aarav Sharma", "email": "aarav@example.com", "age": 24, "password": "secretPassword123"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "aarav@example.com", "password": "secretPassword123"}'

# Verify active session (replace <token> with the returned token)
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <token>"

# Logout (revokes the token)
curl -X POST http://localhost:3000/api/auth/logout \
  -H "Authorization: Bearer <token>"

# Create a user
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Aarav Sharma", "email": "aarav@example.com", "age": 24, "password": "secretPassword123"}'

# Get all users (requires Bearer token)
curl http://localhost:3000/api/users \
  -H "Authorization: Bearer <token>"

# Get one user (replace <id> with the returned _id)
curl http://localhost:3000/api/users/<id>

# Update a user
curl -X PATCH http://localhost:3000/api/users/<id> \
  -H "Content-Type: application/json" \
  -d '{"age": 25, "role": "admin"}'

# Delete a user
curl -X DELETE http://localhost:3000/api/users/<id>
```

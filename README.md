# User CRUD API (Node.js + Express + MongoDB)

A beginner-friendly REST API for managing users with full CRUD operations (`Create`, `Read`, `Update`, `Delete`).

## Project Structure

```text
node-js-intro/
├── src/
│   ├── config/
│   │   └── db.js                 # Connects to MongoDB using Mongoose
│   ├── models/
│   │   └── user.model.js         # User schema & validation rules
│   ├── controllers/
│   │   └── user.controller.js    # Business logic for CRUD operations
│   ├── routes/
│   │   └── user.routes.js        # Defines /api/users endpoints
│   ├── middleware/
│   │   └── error.middleware.js   # Handles 404s and API errors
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
| `POST` | `/api/users` | Create a new user |
| `GET` | `/api/users` | Get all users |
| `GET` | `/api/users/:id` | Get a single user by ID |
| `PUT` | `/api/users/:id` | Update a user by ID |
| `PATCH` | `/api/users/:id` | Partially update a user by ID |
| `DELETE` | `/api/users/:id` | Delete a user by ID |

### User Fields

- `name` (string, required, 2-100 chars)
- `email` (string, required, unique, valid email)
- `age` (number, optional, 0-150)
- `role` (string, optional, `"user"` or `"admin"`, defaults to `"user"`)

> **Note:** This starter project omits passwords to keep the CRUD flow simple. When you add authentication later, hash passwords (e.g., with `bcrypt`) and never return them in API responses.

## Quick `curl` Examples

```bash
# Create a user
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Aarav Sharma", "email": "aarav@example.com", "age": 24}'

# Get all users
curl http://localhost:3000/api/users

# Get one user (replace <id> with the returned _id)
curl http://localhost:3000/api/users/<id>

# Update a user
curl -X PATCH http://localhost:3000/api/users/<id> \
  -H "Content-Type: application/json" \
  -d '{"age": 25, "role": "admin"}'

# Delete a user
curl -X DELETE http://localhost:3000/api/users/<id>
```

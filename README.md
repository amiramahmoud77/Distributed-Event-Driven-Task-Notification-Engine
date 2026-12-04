# Task Engine

A task manager API with a React dashboard. When a task is created or changes, the API puts an event on a queue and a background worker sends the email, so a request never waits for the mail server.

The project is growing into a project manager with deadline forecasting. See the [roadmap](#roadmap).

---

## Tech stack

**Backend**
- Node.js and TypeScript, with Express
- MongoDB and Mongoose
- BullMQ and Redis for the event queue
- JWT authentication with roles (admin and user)
- Helmet, Express Rate Limit, and Winston for security and logging
- Nodemailer for email notifications
- OpenAPI 3.0 and Swagger UI, with the docs split into YAML files under `src/docs/`
- Vitest and Supertest for tests, using an in-memory MongoDB

**Frontend**
- React and TypeScript, built with Vite
- Tailwind CSS and lucide-react icons
- Calls `/api/*` with relative paths, and the Vite dev proxy forwards them to the backend

**DevOps**
- Docker and Docker Compose
- GitHub Actions for build, tests, and publishing the image to Docker Hub

---

## What is included

- **Authentication and roles:** signup and login with JWT. An admin can see and delete every task, and a user sees only their own.
- **Tasks:** create, list, read, edit, and delete. A task belongs to the user who created it, and someone else's task looks like a missing one (404).
- **Filtering, search, and pagination:** filter by status and priority, search by title, and page through results (10 per page by default, at most 100).
- **Status workflow:** a task is `PENDING`, `IN_PROGRESS`, `COMPLETED`, or `FAILED`, and the status has its own endpoint.
- **Events and notifications:** creating a task or changing its status sends an event to the queue, and a worker sends the email.
- **Error handling and logging:** one error handler, and Winston logs. In development they go to the console and to files in `logs/`. In production they are printed to the console as JSON, so the hosting platform can collect them.
- **Security:** Helmet headers, rate limiting, a CORS allowlist, and support for running behind a proxy.
- **API docs:** Swagger UI at `/api-docs`, checked by a test so it cannot drift away from the real routes.
- **Dashboard:** signup and login, a task list with filters, search, and sorting, creating tasks, changing their status, deleting them, and light and dark mode.

---

## Access URLs (when running with Docker)

| Service | URL |
| :--- | :--- |
| Frontend (Vite) | http://localhost:5173 |
| Backend API | http://localhost:5001 |
| Swagger docs | http://localhost:5001/api-docs |
| Health check | http://localhost:5001/health |
| MongoDB (from the host, for example Compass) | `mongodb://127.0.0.1:27018` |
| Redis (from the host) | `127.0.0.1:6379` |

---

## API endpoints

All task endpoints need an `Authorization: Bearer <token>` header. The full request and response shapes are in Swagger.

**Auth**

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Register (`name`, `email`, `password`) and receive a JWT |
| `POST` | `/api/auth/login` | Log in (`email`, `password`) and receive a JWT |

**Tasks**

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tasks` | List tasks. Query: `page`, `limit`, `status`, `priority`, `search` |
| `POST` | `/api/tasks` | Create a task (`title` is required) |
| `GET` | `/api/tasks/{id}` | Get one task |
| `PUT` | `/api/tasks/{id}` | Edit title, description, priority, or due date |
| `PATCH` | `/api/tasks/{id}/status` | Change the status |
| `DELETE` | `/api/tasks/{id}` | Delete a task |

**Other**

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Answers 200 when the app is up and the database is connected |

---

## Event flow

1. A user creates a task or changes its status through the API.
2. The controller adds an event (`TASK_CREATED`, `TASK_UPDATED`, or `TASK_STATUS_CHANGED`) to the BullMQ queue in Redis.
3. The worker in `task.worker.ts` picks the job up in the background.
4. The worker calls the email service, which notifies the task owner.

The worker runs inside the API process. On a host that puts idle services to sleep, queued emails wait until the service wakes up.

---

## Environment variables

Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.

| Variable | Needed | Description |
| :--- | :--- | :--- |
| `JWT_SECRET` | Yes | A long random value. The app does not start without it. |
| `MONGO_URI` | No | MongoDB address. Defaults to a local database. |
| `REDIS_HOST`, `REDIS_PORT` | No | Redis address. Default `localhost` and `6379`. |
| `REDIS_USERNAME`, `REDIS_PASSWORD` | No | Needed for a managed Redis such as Redis Cloud. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | No | SMTP settings. Without them, notification emails fail and the failure is logged. |
| `CORS_ORIGIN` | No | Websites allowed to call the API from a browser, separated by commas. |
| `TRUST_PROXY` | No | Number of proxies in front of the app (1 on most hosting platforms). |
| `API_PUBLIC_URL` | No | Public address of the API, shown in Swagger. Defaults to `http://localhost:5000`. |
| `PORT` | No | Port the API listens on. Default `5000`. |
| `JWT_EXPIRES_IN` | No | Token lifetime. Default `1d`. |

To generate a `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Run with Docker

The whole stack starts with one command, and you do not need MongoDB or Redis installed.

1. Start Docker Desktop.
2. Create your `.env` from the example, then set `JWT_SECRET` and the email settings:

   ```bash
   cp .env.example .env
   ```

3. Start everything:

   ```bash
   docker-compose up -d --build
   ```

4. Check the services:

   ```bash
   docker-compose ps
   docker-compose logs app --tail 20
   ```

5. Open http://localhost:5173, create an account, and log in.

To stop everything (the data stays in the `mongo_data` volume):

```bash
docker-compose down
```

### Services

| Service | Image | Notes |
| :--- | :--- | :--- |
| `app` | Built from the root `Dockerfile` | The API and the worker, on host port `5001`. This is a development image that runs `tsx watch`. |
| `frontend` | Built from `Dockerfile.frontend` | The Vite dev server on port `5173`. `VITE_API_PROXY=http://app:5000` tells it where to forward `/api/*`. |
| `mongo` | `mongo:7` | A named volume keeps the data. Host port `27018`. |
| `redis` | `redis:7-alpine` | Runs the BullMQ queue. |

`mongo` has a health check, and `app` waits for it (`condition: service_healthy`), so the API starts only after the database is ready.

---

## Run without Docker

Backend (needs MongoDB and Redis running locally):

```bash
npm install
npm run dev:server
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Outside Docker the Vite proxy points to `http://localhost:5000`. Set `VITE_API_PROXY` before starting Vite to change it.

---

## Tests

```bash
npm test                  # backend
cd frontend && npm test   # frontend
```

Backend tests use an in-memory MongoDB (`mongodb-memory-server`), and the queue is replaced by a mock, so they need no running services.

---

## Production image

`Dockerfile.prod` is a multi-stage build made for deployment:

- Stage 1 installs everything and compiles TypeScript.
- Stage 2 installs only production packages and copies the compiled code.
- The app runs as the `node` user, not as root, with `node dist/server.js`.
- The OpenAPI files in `src/docs/` are copied in, because Swagger reads them at runtime.
- A `HEALTHCHECK` calls `/health`.

Build and run it:

```bash
docker build -f Dockerfile.prod -t task-engine-prod .
docker run -p 5000:5000 --env-file .env task-engine-prod
```

In production set `NODE_ENV=production`. A hosting platform can use `/health` as its health check path.

---

## Continuous integration

GitHub Actions runs on every push and pull request to `main`:

1. **build-and-test:** installs dependencies, compiles with `tsc`, and runs the backend tests (Node 22).
2. **frontend:** type-checks and builds the frontend, and runs its tests.
3. **docker-publish:** after both pass on a push to `main`, builds the Docker image and pushes it to Docker Hub with the repository secrets `DOCKER_USERNAME` and `DOCKER_PASSWORD`.

---

## API documentation

Swagger UI at http://localhost:5001/api-docs, written as YAML files in `src/docs/`:

- `auth.yaml`: signup and login
- `tasks.yaml`: the task endpoints and the `Task` schema

A test checks that every real endpoint is documented, so the docs and the routes stay in step.

---

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| `failed to connect to the docker API` | Docker Desktop is not running. Start it and wait until it is ready. |
| `ports are not available: ... 27017` | Another process holds the port. Compose already maps Mongo to `27018`. If it persists, restart Docker Desktop (`wsl --shutdown`, then reopen it). |
| Red squiggles on every JSX tag in VS Code | Local `node_modules` are missing. Run `npm install` inside `frontend/`, then restart the TS server. Docker is not affected. |
| The frontend loads but login or signup fails | Check `docker-compose logs app`, and confirm `VITE_API_PROXY` is set on the `frontend` service. |
| The API exits right away with `JWT_SECRET is not set` | Add `JWT_SECRET` to `.env`. |

---

## Roadmap

Planned, not built yet:

- Companies, with users who belong to a company
- Projects with start and end dates, and teams
- Task assignees and time estimates
- A forecast that answers "will we finish on time?"
- A separate worker service
# TaskFlow – Project Management & Issue Tracking System

A full-stack web app where teams manage projects, assign tasks, track progress on a Kanban board, report bugs and view analytics. Built with **HTML, CSS, vanilla JavaScript, Node.js, Express and MongoDB** (no frontend framework).

> Add your screenshots to `docs/screenshots/` and link them here (see [Screenshots](#screenshots)).

## Features

| Module | What it does |
|---|---|
| **Authentication** | Register, login, logout, bcrypt password hashing, JWT, protected routes, rate-limited auth endpoints |
| **Role-based access** | `admin`, `manager`, `developer`. Enforced on the server, not just hidden in the UI |
| **Dashboard** | Live stats (projects, tasks, completed, pending, overdue, open issues), charts and recent activity, all from the database |
| **Projects** | Create, edit, delete, deadlines, status, team members, search and filter |
| **Tasks** | Create and assign, priority, due dates, status, search and filters (project, status, priority, mine, overdue) |
| **Kanban board** | To Do / In Progress / Completed with drag and drop. Card order is saved |
| **Issue tracking** | Report bugs, priority, assignee, status workflow, comments, resolve |
| **Team management** | Admins add members and change roles. Others see teammates who share a project |
| **Reports** | Created vs completed per month, team productivity, priority split, **CSV export** |
| **Activity log** | Every important action is recorded and shown on the dashboard |

**Light and dark theme**, responsive layout (mobile, tablet, desktop).

## Tech stack
- **Frontend:** HTML5, CSS3, vanilla JavaScript (Fetch API), Chart.js
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose
- **Auth and security:** JWT, bcryptjs, helmet, CORS, express-rate-limit, express-validator
- **Tools:** Git, GitHub, Postman, VS Code

## Project structure
```
taskflow/
├── server/
│   ├── config/        database connection
│   ├── models/        User, Project, Task, Issue, Comment, Activity
│   ├── controllers/   business logic
│   ├── routes/        API endpoints and validation rules
│   ├── middleware/    auth, authorize (roles), validate, errorHandler
│   ├── utils/         ApiError, asyncHandler, projectAccess, logActivity
│   ├── seed.js        optional demo data
│   ├── app.js
│   └── server.js
├── public/            frontend (pages, css, js)
├── docs/              API.md, SCHEMA.md, TESTING.md, DEPLOYMENT.md, screenshots/
├── .env.example
└── package.json
```

## Getting started

**Requirements:** Node.js 18+ and MongoDB (local) or a free MongoDB Atlas cluster.

```bash
git clone https://github.com/<your-username>/taskflow.git
cd taskflow
npm install
```

Create a `.env` file (copy `.env.example`) and fill it in:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=<long random string>
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5000
```

Generate a secret with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it:
```bash
npm run dev      # development with auto-restart
# or
npm start        # production
```

Open http://localhost:5000. **The first account you register becomes the admin.**

### Optional: load demo data
```bash
npm run seed
```
Creates demo users, projects, tasks and issues (password `Demo1234`):
`admin@taskflow.demo`, `manager@taskflow.demo`, `dev@taskflow.demo`.

## Roles
| Action | Admin | Manager | Developer |
|---|---|---|---|
| See all projects | yes | own and member | own and member |
| Create projects | yes | yes | no |
| Edit/delete a project | yes | if owner | no |
| Create tasks and issues | yes | members | members |
| Edit/delete a task or issue | yes | owner or creator | creator only |
| Change status | yes | if owner, creator or assigned | if assigned to them |
| Add members, change roles | yes | no | no |

## Documentation
- [API reference](docs/API.md)
- [Database schema](docs/SCHEMA.md)
- [Testing guide](docs/TESTING.md)
- [Deployment guide](docs/DEPLOYMENT.md)

## Security
- Passwords hashed with bcrypt (cost 12), never returned by the API
- JWT in the `Authorization` header, secrets only in `.env` (git-ignored)
- Roles and project membership checked on every request
- Input validation, rate limiting on login and register, security headers (helmet)
- User text is escaped before display (XSS) and CSV exports are protected against formula injection
- The role in a register request is ignored, so nobody can sign up as admin

## Screenshots
Take these once the app is running and save them in `docs/screenshots/`:

| Page | File |
|---|---|
| Dashboard | `dashboard.png` |
| Projects | `projects.png` |
| Kanban board | `kanban.png` |
| Issues | `issues.png` |
| Reports | `reports.png` |

Then add lines like `![Dashboard](docs/screenshots/dashboard.png)` below this heading.

## Roadmap
Not included yet: real-time notifications (Socket.IO), file attachments, deadline reminder emails, email invitations, automated tests.

## License
MIT. See [LICENSE](LICENSE). Replace `[Your Name]` in the license with your name.

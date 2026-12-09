# TaskFlow API

Base URL: `http://localhost:5000/api`
Protected routes need the header `Authorization: Bearer <token>`.
All responses are JSON: `{ "success": true, ... }` or `{ "success": false, "message": "..." }`.

## Auth
| Method | Endpoint | Auth | Body | Notes |
|---|---|---|---|---|
| POST | /auth/register | - | name, email, password | First user becomes `admin`, others `developer` |
| POST | /auth/login | - | email, password | Returns `token` and `user` |
| GET | /auth/me | yes | - | Current user |
| POST | /auth/logout | yes | - | Client deletes the token |

## Users
| Method | Endpoint | Who | Notes |
|---|---|---|---|
| GET | /users | any logged-in user | Admin/manager: everyone. Developer: only people who share a project |
| POST | /users | admin | Body: name, email, password, role. Adds a team member |
| PUT | /users/:id/role | admin | Body: `role`. The last admin cannot be demoted |

## Projects
| Method | Endpoint | Who | Notes |
|---|---|---|---|
| GET | /projects?search=&status= | any logged-in user | Admin sees all; others see projects they own or belong to |
| POST | /projects | admin, manager | Body: name, description, deadline, status, members[] |
| GET | /projects/:id | admin or member | 403 if not a member |
| PUT | /projects/:id | admin or owner | Any of: name, description, deadline, status, members[] |
| DELETE | /projects/:id | admin or owner | |

`status` is one of `active`, `on_hold`, `completed`. `deadline` is an ISO date or `null`.
The owner is always kept in `members`.

## Tasks
| Method | Endpoint | Who | Notes |
|---|---|---|---|
| GET | /tasks?project=&status=&priority=&assignee=me&search=&overdue=true | any logged-in user | Only tasks from projects you belong to (admin: all) |
| POST | /tasks | project member or admin | Body: project, title, description, assignee, priority, status, dueDate |
| GET | /tasks/:id | project member or admin | |
| PUT | /tasks/:id | owner / admin / creator: all fields. Assignee: `status` only | Cannot move a task to another project |
| DELETE | /tasks/:id | owner / admin / creator | |
| PUT | /tasks/:id/move | assignee, owner, creator or admin | Body: `status`, `position` (0-based index in the column). Used by the Kanban board |

`GET /tasks` also accepts `sort=order` to return tasks in manual Kanban order.

`status`: `todo`, `in_progress`, `completed`. `priority`: `low`, `medium`, `high`, `urgent`.
The assignee must be a member of the task's project. Deleting a project deletes its tasks.

## Issues
| Method | Endpoint | Who | Notes |
|---|---|---|---|
| GET | /issues?project=&status=&priority=&assignee=me&search= | any logged-in user | Only issues from your projects |
| POST | /issues | project member or admin | Body: project, title, description, assignee, priority |
| GET | /issues/:id | project member or admin | |
| PUT | /issues/:id | owner / admin / reporter: all fields. Assignee: `status` only | `status`: open, in_progress, resolved, closed |
| DELETE | /issues/:id | owner / admin / reporter | Also deletes its comments |
| GET | /issues/:id/comments | project member or admin | Oldest first |
| POST | /issues/:id/comments | project member or admin | Body: `body` (1-1000 chars) |

## Dashboard
| Method | Endpoint | Notes |
|---|---|---|
| GET | /dashboard | Stats, tasks by status, project progress, last 10 activities (scoped to your projects) |

## Reports
| Method | Endpoint | Notes |
|---|---|---|
| GET | /reports/summary?months=6 | Monthly created/completed, team productivity, priority split, totals |
| GET | /reports/export.csv | CSV of all tasks you can see (send the Bearer token) |

## Status codes
200 OK, 201 Created, 400 validation error, 401 not logged in, 403 not allowed, 404 not found, 409 duplicate, 500 server error.

# Testing guide

## 1. Quick start with demo data
```bash
npm run seed
npm run dev
```
Log in with `admin@taskflow.demo` / `Demo1234`.

## 2. Manual checklist
**Authentication**
- [ ] Register a new account (first account is admin)
- [ ] Registering the same email again shows an error
- [ ] Wrong password shows "Invalid email or password"
- [ ] Opening `/pages/dashboard.html` while logged out redirects to login

**Projects (admin/manager)**
- [ ] Create, edit and delete a project, assign members, set a deadline
- [ ] A developer sees only projects they belong to and has no Create button

**Tasks and Kanban**
- [ ] Create a task, change status from the table, edit and delete it
- [ ] Filters: project, status, priority, assigned to me, overdue
- [ ] Drag a card to another column, refresh: it stays
- [ ] Reorder cards inside a column, refresh: order stays
- [ ] A developer can only drag tasks assigned to them

**Issues**
- [ ] Report an issue, assign it, add comments, mark it resolved

**Team**
- [ ] Admin adds a member and changes a role
- [ ] Demoting the only admin is refused

**Dashboard and reports**
- [ ] Numbers change after creating or completing tasks
- [ ] Charts draw, and redraw after switching theme
- [ ] Export CSV downloads and opens in Excel

## 3. API testing with Postman
1. `POST /api/auth/login` and copy the `token`.
2. Add the header `Authorization: Bearer <token>` to other requests.
3. Check status codes: 200/201 success, 400 validation, 401 not logged in, 403 not allowed, 404 not found, 409 duplicate.

Endpoints are listed in [API.md](API.md).

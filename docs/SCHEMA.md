# Database schema (MongoDB + Mongoose)

All collections have `createdAt` / `updatedAt` (Activity only has `createdAt`).

## users
| Field | Type | Notes |
|---|---|---|
| name | String | 2-60 chars |
| email | String | unique, lowercase |
| password | String | bcrypt hash, never returned (`select: false`) |
| role | String | `admin`, `manager`, `developer` |
| avatar | String | optional |

## projects
| Field | Type | Notes |
|---|---|---|
| name | String | 2-80 chars |
| description | String | max 1000 |
| owner | ObjectId → users | creator |
| members | [ObjectId → users] | always includes the owner |
| deadline | Date | optional |
| status | String | `active`, `on_hold`, `completed` |

Indexes: `owner`, `members`.

## tasks
| Field | Type | Notes |
|---|---|---|
| title, description | String | |
| project | ObjectId → projects | required |
| assignee | ObjectId → users | must be a project member |
| createdBy | ObjectId → users | |
| status | String | `todo`, `in_progress`, `completed` |
| priority | String | `low`, `medium`, `high`, `urgent` |
| dueDate, completedAt | Date | |
| order | Number | position inside a Kanban column |

Indexes: `{project, status}`, `{assignee, dueDate}`.

## issues
| Field | Type | Notes |
|---|---|---|
| title, description | String | |
| project | ObjectId → projects | |
| reporter, assignee | ObjectId → users | |
| priority | String | `low`, `medium`, `high`, `urgent` |
| status | String | `open`, `in_progress`, `resolved`, `closed` |
| resolvedAt | Date | |

## comments
| Field | Type | Notes |
|---|---|---|
| body | String | 1-1000 chars |
| author | ObjectId → users | |
| parentType / parentId | String / ObjectId | `issue` (task supported by the schema) |
| project | ObjectId → projects | used for access checks and cascade delete |

## activities
| Field | Type | Notes |
|---|---|---|
| actor | ObjectId → users | |
| action | String | created, updated, moved, commented... |
| entityType / entityId | String / ObjectId | project, task, issue, comment |
| project | ObjectId → projects | |
| message | String | human-readable text |

## Relationships
```
User ──< Project (owner)         Project ──< Task ──> User (assignee)
User >──< Project (members)      Project ──< Issue ──< Comment
Project ──< Activity             Deleting a project deletes its tasks, issues, comments and activity.
```

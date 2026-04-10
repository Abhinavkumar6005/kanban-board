# Real-time Kanban Board

## Architectural Choices

### Backend (Node.js/Express/MongoDB/Socket.io)
- **Models**: `Task` (title, status, order: float for stable reordering, version: int for concurrency)
- **AuditTrail**: Logs all changes (action, prev/new status/order, userId: socket.id, timestamp)
- **API**: `/api/tasks` (GET all grouped/sorted, POST create, PATCH/:id move/reorder)
- **Concurrency**: Version check - PATCH fails (409) if version mismatch → prevents overwrites
- **Real-time**: Socket.io broadcasts 'tasksUpdate' after valid changes

### Frontend (Next.js 16 App Router)
- **State**: Zustand hook (`useTasks`) for optimistic updates + refetch on conflict
- **UI**: Tailwind + dnd-kit for smooth cross-column drag/reorder
- **Sync**: Socket.io listener triggers refetch; optimistic for instant feedback
- **Error Handling**: Auto port detection, rollback on 409/ failures

### Conflict Resolution
1. Client optimistically updates local state
2. Server validates version → increments if match, 409 if conflict
3. Client refetches on 409 → UI syncs to latest
No data corruption, minimal flicker

## Quick Start

### Prerequisites
- MongoDB running (local:27017)

### Backend
```bash
cd backend
npm install
npm run dev  # http://localhost:5000 (auto port if busy)
```

### Frontend
```bash
cd frontend/frontend
npm install
npm run dev  # http://localhost:3000 (auto port)
```

## Testing
1. Open 2+ browser tabs to frontend URL
2. Create tasks, drag between columns → **instant sync**
3. Rapid simultaneous drags → **conflict detection/rollback**
4. Check MongoDB: `kanban.audits` for full history

## File Structure
```
kanban-board/
├── backend/
│   ├── server.js      # Express + Socket.io
│   ├── models/        # Task, Audit
│   └── routes/tasks.js # API endpoints
└── frontend/frontend/ # Next.js app
    ├── app/page.tsx   # KanbanBoard
    ├── hooks/useTasks.ts # Zustand + API/Socket
    ├── components/
    └── types.ts
```

Performance: O(1) reorders via float order, efficient queries.

All core requirements met: real-time, persistent reorder, concurrency handling, audit trail.

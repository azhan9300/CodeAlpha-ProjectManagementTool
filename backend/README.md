# CodeAlpha ProjectManagementTool - Backend

This is the backend for the CodeAlpha ProjectManagementTool.

Stack:
- Node.js + Express
- Prisma ORM with SQLite (dev)
- Socket.io for real-time updates
- JWT authentication

Setup:
1. cd backend
2. npm install
3. npx prisma generate
4. npx prisma migrate dev --name init
5. npm run dev
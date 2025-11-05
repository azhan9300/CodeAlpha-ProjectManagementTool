# CodeAlpha ProjectManagementTool

This archive contains a full-stack starter for the Project Management Tool required for CodeAlpha internship.

Structure:
- backend/  (Express + Prisma + SQLite + Socket.io)
- frontend/ (Vite + React + Tailwind + Socket.io-client)

Quick start (development):
1. Backend:
   - cd backend
   - npm install
   - npx prisma generate
   - npx prisma migrate dev --name init
   - npm run dev
2. Frontend:
   - cd frontend
   - npm install
   - npm run dev

Notes:
- Backend listens on port 4000 by default.
- Frontend dev server runs on port 3000 and expects backend at http://localhost:4000
- JWT secret is read from environment variable JWT_SECRET (optional)
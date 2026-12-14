# CMA Academy Management

Responsive React and TypeScript admin dashboard for the Martial Arts Academy Management System.

## Run locally

```powershell
npm install
npm run dev
```

Production build:

```powershell
npm run build
```

## Project structure

```text
frontend/  - React and Vite user interface
backend/   - Express and Mongoose API
```

## MongoDB backend

1. Copy `backend/.env.example` to `backend/.env`.
2. Set `MONGODB_URI` to a local or MongoDB Atlas connection string.
3. Start MongoDB.
4. Run both frontend and API:

```powershell
npm run dev:full
```

The API runs at `http://localhost:5000`; Vite proxies `/api` requests.

Run each side separately:

```powershell
npm run dev --workspace frontend
npm run dev --workspace backend
```
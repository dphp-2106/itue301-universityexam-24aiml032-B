# MediSlot Clinic Appointment Booking System

A full-stack clinic appointment booking platform built with **React (Vite)**, **Express.js**, and **MongoDB (Mongoose)** for **ITUE301 · Set B**.

## Project Structure

```text
├── backend/
│   ├── controllers/        # Auth, Doctor, and Appointment route handlers
│   ├── events/             # Custom EventEmitter singleton (appointmentEvents.js)
│   ├── listeners/          # Async SMS reminder listener (reminderListener.js)
│   ├── middleware/         # requestLogger, authGuard, authorize, validateAppointment, errorHandler
│   ├── models/             # User, Doctor, and Appointment Mongoose schemas
│   ├── routes/             # Express routers mounted at /api/v1
│   ├── utils/              # node-cache instance (60s TTL)
│   ├── .env.example
│   ├── package.json
│   ├── seed.js             # Seeds 4 doctors and 1 doctor login account
│   └── server.js           # Express app entry point
├── frontend/
│   ├── src/
│   │   ├── components/     # AppointmentCard, NavBar, ProtectedRoute
│   │   ├── context/        # AuthContext (user, token, role, login, logout)
│   │   ├── pages/          # LoginPage, BookAppointmentPage, MyAppointmentsPage, DoctorPanel (lazy)
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## MongoDB Setup Steps

1. Ensure MongoDB Community Server is installed and running locally on `127.0.0.1:27017` (or use a MongoDB Atlas connection string).
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   MONGO_URI=mongodb://127.0.0.1:27017/medislot
   JWT_SECRET=your_jwt_secret_here
   PORT=5000
   ```
3. Seed the database with initial doctors (including one unavailable doctor) and a doctor account (`doctor@medislot.com` / `doctor123`):
   ```bash
   cd backend
   node seed.js
   ```

---

## Backend Run Instructions

```bash
cd backend
npm install
npm start
# or: node server.js
```

The backend listens on `http://localhost:5000` and exposes REST endpoints under `/api/v1/`:
- `POST /api/v1/auth/register` (Public — registers a patient)
- `POST /api/v1/auth/login` (Public — returns JWT with 1h expiry)
- `GET /api/v1/doctors` (Public — cached with `node-cache`, 60s TTL)
- `PATCH /api/v1/doctors/:id` (Doctor — toggles `isAvailable`, invalidates cache)
- `POST /api/v1/appointments` (Patient — books slot, computes fee, emits `appointment-booked`)
- `GET /api/v1/appointments/my` (Patient — lists own appointments, newest first)
- `PATCH /api/v1/appointments/:id/cancel` (Owner only — cancels `booked` appointment)
- `PATCH /api/v1/appointments/:id/status` (Doctor — advances status forward only)

---

## Frontend Run Instructions

1. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000/api/v1
   ```
2. Install dependencies and start the Vite dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

---

## Task 2: Lazy Loading Bundle Size Comparison

Measured using `npm run build` (`vite build`) before and after switching `DoctorPanel` to `React.lazy` + `Suspense`:

| Build State | Main JS Bundle | Main JS (Gzip) | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- | :--- |
| **Before Lazy Loading** | `176.58 kB` (`index-DRbHjofC.js`) | `56.78 kB` | None (bundled in main) |
| **After Lazy Loading** | `177.37 kB` (`index-RNWN6EVe.js`) | `57.20 kB` | `0.49 kB` (`DoctorPanel-BL8kCe2O.js`, `0.34 kB` gzip) |

`DoctorPanel` is split into an independent chunk (`DoctorPanel-BL8kCe2O.js`) and downloaded only when `/doctor` is visited.

---

## Task 3: Richardson Maturity Model Level

This API reaches **Richardson Maturity Model Level 2**. It models clinic entities as distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`), uses appropriate HTTP verbs (`GET`, `POST`, `PATCH`) for operations, and returns standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), while omitting hypermedia controls (HATEOAS) required for Level 3.

---

## Task 5(b): Cache Response-Time Evidence (`GET /api/v1/doctors`)

Measured across 3 cache `MISS` requests (after startup and `PATCH /api/v1/doctors/:id` invalidations) and 3 cache `HIT` requests:

| Request # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| :--- | :--- | :--- |
| **1** | `19.20 ms` (server: `6 ms`) | `7.81 ms` (server: `1 ms`) |
| **2** | `9.01 ms` (server: `1 ms`) | `7.43 ms` (server: `0 ms`) |
| **3** | `8.38 ms` (server: `1 ms`) | `17.81 ms` (server: `0 ms`) |
| **Average** | **`12.20 ms`** (server: **`2.67 ms`**) | **`11.02 ms`** (server: **`0.33 ms`**) |

**Interpretation:** Serving `GET /api/v1/doctors` from `node-cache` eliminates the MongoDB query overhead, dropping server-side processing time from an average of `2.67 ms` (MISS) to `0.33 ms` (HIT) (~8x faster on the server).

---

## Task 5(d): Scaling Analysis (3 Instances Behind a Load Balancer)

Running 3 instances behind a load balancer breaks stateless service design in three ways: (1) `node-cache` is per-process, so invalidating on one instance leaves stale doctor availability on the other two; (2) an in-process `EventEmitter` cannot share work across instances and loses pending reminders if an instance restarts; and (3) two concurrent bookings for the same slot routed to different instances can both pass the `findOne` check and double-book. To keep the API stateless, replace `node-cache` with a shared **Redis** cache, replace `EventEmitter` with a persistent message broker/queue (e.g., **BullMQ/Redis** or **RabbitMQ**), and enforce a **MongoDB partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status != 'cancelled'` (or use transactions).

# 🏋️ Gym Membership Management System

A secure, scalable backend REST API for managing gym memberships, trainers, attendance, and subscriptions. Built with **Node.js**, **Express.js**, **MongoDB**, and **JWT Authentication**.

---

## 📌 Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js |
| Framework | Express.js |
| Database | MongoDB + Mongoose |
| Authentication | JWT (Access + Refresh Tokens) |
| Password Hashing | bcryptjs |
| Validation | Joi |
| Security | Helmet, CORS |

---

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/gym-membership-management.git
cd gym-membership-management
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/gym_management
JWT_ACCESS_SECRET=your_super_secret_access_key
JWT_REFRESH_SECRET=your_super_secret_refresh_key
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
NODE_ENV=development
```

### 4. Seed the Database

```bash
npm run seed
```

### 5. Start the Server

```bash
# Development
npm run dev

# Production
npm start
```

---

## 🔐 Test Credentials (after seeding)

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@gym.com             | Admin@123    |
| Trainer | rahul.trainer@gym.com     | Trainer@123  |
| Trainer | priya.trainer@gym.com     | Trainer@123  |
| Member  | arjun@member.com          | Member@123   |
| Member  | sneha@member.com          | Member@123   |

---

## 📁 Project Structure

```
src/
├── config/
│   └── database.js          # MongoDB connection
├── controllers/
│   ├── authController.js    # Auth logic
│   ├── membershipController.js
│   ├── trainerController.js
│   ├── attendanceController.js
│   └── adminController.js
├── middleware/
│   ├── auth.js              # JWT + RBAC middleware
│   └── validation.js        # Joi schemas
├── models/
│   ├── User.js              # User schema (Admin/Trainer/Member)
│   ├── Membership.js        # Plan + Subscription schemas
│   ├── Workout.js           # Workout schema
│   └── Attendance.js        # Attendance schema
├── routes/
│   ├── authRoutes.js
│   ├── membershipRoutes.js
│   ├── trainerRoutes.js
│   ├── attendanceRoutes.js
│   └── adminRoutes.js
├── utils/
│   ├── jwt.js               # Token helpers
│   ├── apiResponse.js       # Standardised responses
│   └── seeder.js            # DB seed script
└── server.js                # App entry point
```

---

## 🌐 API Reference

Base URL: `http://localhost:5000/api/v1`

### 🔐 Auth  `/api/v1/auth`

| Method | Endpoint              | Access  | Description          |
|--------|-----------------------|---------|----------------------|
| POST   | /register             | Public  | Register new user    |
| POST   | /login                | Public  | Login & get tokens   |
| POST   | /refresh-token        | Public  | Refresh access token |
| POST   | /logout               | Auth    | Logout               |
| GET    | /me                   | Auth    | Get own profile      |
| PATCH  | /me                   | Auth    | Update own profile   |
| PATCH  | /me/change-password   | Auth    | Change password      |

### 💳 Membership  `/api/v1/membership`

| Method | Endpoint      | Access  | Description              |
|--------|---------------|---------|--------------------------|
| GET    | /plans        | Auth    | List all plans           |
| GET    | /plans/:id    | Auth    | Get plan details         |
| POST   | /plans        | Admin   | Create a plan            |
| PUT    | /plans/:id    | Admin   | Update a plan            |
| DELETE | /plans/:id    | Admin   | Archive a plan           |
| POST   | /subscribe    | Member  | Subscribe to a plan      |
| POST   | /renew        | Member  | Renew subscription       |
| GET    | /my           | Member  | My active subscription   |
| GET    | /my/history   | Member  | Subscription history     |
| GET    | /all          | Admin   | All subscriptions        |

### 🏃 Trainer & Workouts  `/api/v1/trainer`

| Method | Endpoint                  | Access           | Description          |
|--------|---------------------------|------------------|----------------------|
| GET    | /                         | Admin            | All trainers         |
| POST   | /assign-member            | Admin/Trainer    | Assign member        |
| GET    | /my-members               | Trainer          | Assigned members     |
| POST   | /workouts                 | Admin/Trainer    | Create workout       |
| GET    | /workouts                 | All              | List workouts        |
| GET    | /workouts/:id             | All              | Workout details      |
| PUT    | /workouts/:id             | Admin/Trainer    | Update workout       |
| POST   | /workouts/:id/progress    | Admin/Trainer    | Add progress note    |

### 📅 Attendance  `/api/v1/attendance`

| Method | Endpoint                  | Access           | Description            |
|--------|---------------------------|------------------|------------------------|
| POST   | /check-in                 | All              | Daily check-in         |
| POST   | /check-out                | All              | Daily check-out        |
| GET    | /my                       | Member           | My attendance history  |
| GET    | /member/:memberId         | Admin/Trainer    | Member attendance      |
| GET    | /today-active             | Admin/Trainer    | Currently in gym       |
| GET    | /monthly-report           | Admin            | Monthly report         |

### 👑 Admin  `/api/v1/admin`

| Method | Endpoint                      | Access | Description              |
|--------|-------------------------------|--------|--------------------------|
| GET    | /dashboard                    | Admin  | Analytics dashboard      |
| GET    | /members                      | Admin  | All members              |
| GET    | /members/:id                  | Admin  | Member details           |
| PATCH  | /users/:id/toggle-block       | Admin  | Block/unblock user       |
| PUT    | /users/:id                    | Admin  | Update any user          |
| DELETE | /users/:id                    | Admin  | Delete user              |
| GET    | /reports/subscriptions        | Admin  | Subscription reports     |

---

## 🔑 Authentication Flow

1. Register or Login → receive `accessToken` (15 min) + `refreshToken` (7 days)
2. Include `Authorization: Bearer <accessToken>` in protected requests
3. When access token expires → `POST /auth/refresh-token` with `refreshToken`
4. On logout → refresh token is invalidated server-side

---

## 🛡️ Security Features

- **JWT Access + Refresh Token** rotation
- **bcrypt** password hashing (cost factor 12)
- **Role-based middleware** (admin / trainer / member)
- **Helmet** for HTTP security headers
- **CORS** protection
- **Input validation** via Joi schemas
- **Blocked users** cannot authenticate
- **Expired subscription** check before attendance

---

## 🗄️ Database Concepts Used

- ✅ Arrays (features, exercises, refreshTokens)
- ✅ Nested Objects (price, duration, schedule, address)
- ✅ ObjectId References (trainer→members, subscription→plan)
- ✅ Aggregation Pipelines (dashboard, reports)
- ✅ Pagination (all list endpoints)
- ✅ Indexing (email, role, status, date fields)
- ✅ Unique compound index (member + dateString for attendance)

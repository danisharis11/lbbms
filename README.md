# Library Book Borrowing Management System (LBBMS)

**Course:** BIT20803 Database System (Semester I 2026/2027) — Group 5  
**Stack:** Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · MySQL (`mysql2/promise`)

A complete, production-clean web-based **Library Book Borrowing Management System** implementing strictly the **8 normalized relational tables (3NF)** and **7 business rules** defined in the Group 5 Project Proposal.

---

## 1. Strict ERD & Scope Compliance

### 8 Normalized MySQL Tables (`lbbms`)
No extra tables or undocumented columns are introduced — the physical database matches our ERD 1-to-1:

1. **`USER`** (`User_ID` PK, `Full_Name`, `Email` UNIQUE, `Password`, `Contact_Number`, `User_Role`)
2. **`CATEGORY`** (`Category_ID` PK, `Category_Name` UNIQUE)
3. **`BOOK`** (`Book_ID` PK, `Category_ID` FK, `Title`, `Author`, `Publisher`, `ISBN` UNIQUE)
4. **`BOOK_COPY`** (`Copy_ID` PK, `Book_ID` FK, `Availability_Status`)
5. **`BORROWING`** (`Borrowing_ID` PK, `User_ID` FK, `Admin_ID` FK nullable, `Request_Date`, `Approval_Date`, `Borrowing_Date`, `Borrowing_Status`)
6. **`BORROWING_DETAIL`** (`Detail_ID` PK, `Borrowing_ID` FK, `Copy_ID` FK, `Due_Date`, `Return_Date`)
7. **`EXTENSION_REQUEST`** (`Extension_ID` PK, `Detail_ID` FK, `Admin_ID` FK nullable, `Request_Date`, `Requested_Due_Date`, `Approval_Status`)
8. **`FINE`** (`Fine_ID` PK, `Detail_ID` FK UNIQUE, `Fine_Amount`, `Fine_Date`, `Payment_Status`)

### Scope Guardrails (Proposal Section 1.7)
- Single library management only (no multi-branch inventory).
- Counter fine settlement recorded by Administrator only (no online payment gateway).
- Deterministic typographic book covers rendered in React from `Title`, `Author`, `Category_Name`, and `ISBN` (no image URL column added to `BOOK`).
- No book recommendation engine.

### Enforced Business Rules (Application + DBMS Level)
| Rule | Enforcement |
| :--- | :--- |
| **Rule 1 — Max 3 Books Limit** | Enforced in Server Action transaction (`BORROWING_DETAIL` active + pending count ≤ 3) **and** MySQL trigger `trg_borrowing_detail_before_insert`. |
| **Rule 2 — Standard 14-Day Loan** | Automatically sets `Due_Date = DATE_ADD(CURDATE(), INTERVAL 14 DAY)` on Admin approval. |
| **Rule 3 — Admin Approval Required** | New member requests start as `Pending` (`Admin_ID = NULL`); copies remain `Available` until approved. |
| **Rule 4 — Overdue / Unpaid Fine Block** | Members with any overdue unreturned copy or `Unpaid` fine are blocked from new borrowing requests and extension requests until cleared. |
| **Rule 5 — Fixed RM 0.50/Day Late Fee** | Automatically calculated and inserted into `FINE` (`Payment_Status = 'Unpaid'`) when an overdue copy is returned. |
| **Rule 6 — Extension Up to +7 Days** | Members may request 1–7 extra days before due date; Admin approval atomically updates `BORROWING_DETAIL.Due_Date`. |
| **Rule 7 — Single Active Loan per Copy** | Enforced via `SELECT ... FOR UPDATE` row locking on `BOOK_COPY` **and** MySQL trigger `trg_borrowing_detail_before_insert`. |

---

## 2. Prerequisites

- **Node.js** `v20+` (verified with `v22.15.0`) and `npm`
- **XAMPP** (MySQL / MariaDB running on `127.0.0.1:3306`) or standalone MySQL 8.x

---

## 3. Step-by-Step Setup & Installation

### Step 1: Start MySQL & Import the Database
1. Open **XAMPP Control Panel** and click **Start** on **MySQL** (and **Apache** if using phpMyAdmin).
2. Import the schema and seed data using **either** phpMyAdmin **or** the MySQL CLI:

#### Option A — phpMyAdmin (Browser)
1. Open `http://localhost/phpmyadmin`.
2. Click **Import** (top tab) → choose `database/schema.sql` → click **Import** (creates `lbbms`, all 8 tables, constraints, indexes, and trigger).
3. Select `lbbms` on the left sidebar → click **Import** → choose `database/seed.sql` → click **Import**.

#### Option B — PowerShell / Command Prompt (XAMPP MySQL CLI)
```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < database\schema.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < database\seed.sql"
```
*(Add `-p` after `-u root` if your MySQL `root` account has a password.)*

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env.local` (already generated for local XAMPP defaults):

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=lbbms

# Change to a random 32+ character string before deployment
JWT_SECRET=lbbms-bit20803-group5-super-secret-jwt-key-2026

# Optional Dual-Mode Email (Nodemailer):
# Leave blank to auto-fallback to Ethereal SMTP preview URL / offline local log.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="LBBMS Library <noreply@library.uthm.local>"
```

### Step 3: Install Dependencies & Run
```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification Commands
```bash
npm run typecheck   # TypeScript strict checking (tsc --noEmit)
npm run lint        # ESLint code quality check
npm run build       # Production Next.js Turbopack build
```

---

## 4. Default Admin Account & Initial Seed Data (`database/seed.sql`)

The database starts clean (zero borrowing/extension/fine records) with 1 Administrator account, 7 UTHM course categories (`BIT10103`–`BIT21503` + `UQL10401`), 10 academic reference titles, and 25 available physical copies. Members can self-register at `/register`.

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@uthm.edu.my` | `admin123` | Full Librarian Dashboard (`/admin`, Books, Borrowings, Extensions, Fines, Reports) |

---

## 5. Folder Architecture (Feature-Based Modular)

```text
lbbms/
├── database/
│   ├── schema.sql                # 8 tables (3NF), PK/FK/UNIQUE/CHECK, indexes, MySQL trigger
│   └── seed.sql                  # Realistic academic dataset with bcryptjs hashes
├── proxy.ts                      # Next.js 16 optimistic route redirect boundary
├── app/                          # Thin App Router pages (< 60 lines) + loading skeletons
│   ├── (auth)/                   # /login, /register
│   ├── (member)/                 # /catalog, /my-borrowings, /profile
│   └── (admin)/admin/            # /admin, /books, /borrowings, /extensions, /fines, /reports
├── db/
│   ├── db.ts                     # server-only HMR-safe mysql2 Pool + withTransaction()
│   └── errors.ts                 # Maps MySQL error codes (1062, 1451, 1452, 3819, 45000)
├── lib/
│   ├── action-result.ts          # Typed ActionResult<T> helper
│   ├── email.ts                  # Dual-Mode Nodemailer (SMTP -> Ethereal -> Offline log)
│   └── format.ts                 # RM currency, MY date, overdue days & fine rate constants
├── components/
│   ├── ui/                       # Official shadcn/ui components
│   ├── shared/                   # StatusBadge, BookCover, QuotaMeter, ConfirmDialog, EmptyState, ThemeToggle
│   └── layout/                   # MemberNavbar & collapsible AdminShell sidebar
└── features/                     # Self-contained domain modules (types, schemas, queries, actions, components)
    ├── auth/
    ├── catalog/
    ├── borrowing/
    ├── extensions/
    ├── fines/
    └── reports/
```

---

## 6. Email Notification Behavior (Local Mailpit + Resend / SMTP Fallback)

When an overdue copy is returned or an Administrator clicks **Send Notice / Send Warning** in `/admin/fines`:
1. **Local Mailpit Inbox (100% Offline Classroom Demo):** Run `mailpit` in a terminal with `SMTP_HOST=127.0.0.1` and `SMTP_PORT=1025` in `.env.local`. Emails arrive instantly in the local web inbox at `http://localhost:8025` (and a clickable **Open Preview** button appears in the UI toast).
2. **Resend HTTPS API / Remote SMTP:** If `RESEND_API_KEY` or remote `SMTP_*` credentials are configured in `.env.local`, real emails are sent to external inboxes.
3. **Offline Safe Fallback:** If no mail server is running, the email payload is cleanly logged in the server terminal so the transaction never fails.

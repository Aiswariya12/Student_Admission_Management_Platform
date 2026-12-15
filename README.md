# EduAdmit — Student Admission Management Platform

**Live Deployment:** https://studentadmissionmanagementplatform-production.up.railway.app

A full-stack, role-based student admission management platform designed to unify program eligibility screening, 4-step online applications, faculty split-pane document verification, deterministic merit ranking with optimistic seat locking, Razorpay HMAC-SHA256 fee reconciliation, provisional offer letters with QR digital IDs, and executive analytics.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Framer Motion, TanStack (`@tanstack/react-router`, `@tanstack/react-query`, `@tanstack/react-table`, `@tanstack/react-form`), Lucide Icons, `qrcode.react`
- **Backend:** Java 17, Spring Boot 3.3.4, Spring Security 6 (Stateless JWT + RBAC), Spring Data JPA / Hibernate
- **Database:** MySQL 8.0 (InnoDB, 11 normalized 3NF tables)
- **Testing:** JUnit 5 + Spring MockMvc (28 functional, concurrency, and security test cases)

## Core Modules

1. **Authentication & RBAC:** BCrypt (cost 12) password hashing, email OTP verification, 5-attempt 15-minute lockout (`HTTP 423`), and role enforcement across `APPLICANT`, `DOC_VERIFIER`, `ADMISSION_OFFICER`, and `SUPER_ADMIN`.
2. **Program Eligibility & Seat Matrix:** Pre-submission cutoff checks with statutory category relaxations (`UNRESERVED`, `OBC`, `SC`, `ST`, `EWS`) and live vacant seat tracking.
3. **4-Step Application Intake & Document Vault:** Draft save/resume, distinct program preference ranking (up to 3), final lock (`HTTP 409` duplicate guard), binary magic-byte checks (`PDF`/`JPEG`/`PNG`, `<= 2 MB`), and SHA-256 checksums.
4. **Split-Pane Verifier Workbench:** Side-by-side certificate preview against claimed scores with approval or discrepancy query-resubmission loops.
5. **Merit Engine & Optimistic Seat Allocation:** Weighted composite score (`0.40 * Class XII + 0.60 * Entrance`), 4-tier deterministic tie-breaker, JPA `@Version` optimistic locking (`HTTP 409` on concurrent conflicts), unfilled category conversion, and 72-hour offer expiry + waitlist promotion.
6. **Fee Settlement & Digital Credentials:** Razorpay `HMAC-SHA256` webhook verification, idempotent receipt generation, printable provisional offer letter, and QR Digital Student ID.
7. **Analytics & Immutable Audit Trail:** Conversion funnel metrics, program fill rates, BOM-safe CSV roster export, and append-only audit logs.

## Quick Start (Local Development)

### Prerequisites
- Java 17+
- Node.js 20+
- MySQL 8.0 running on `localhost:3306`

### 1. Configure MySQL Credentials
Create `backend/src/main/resources/application-local.properties` (gitignored) or export environment variables:
```properties
spring.datasource.username=root
spring.datasource.password=your_mysql_password
```
*(You can also run `backend/src/main/resources/schema-mysql.sql` in MySQL Workbench; Hibernate `ddl-auto=update` and `DataSeeder` initialize tables and seed sample data automatically on first boot.)*

### 2. Run Backend & Frontend
```bash
# Development mode (Spring Boot on :8081 + Vite HMR on :5173)
npm install
npm run dev
```
Or import `backend/` as an **Existing Maven Project** in Eclipse / STS and run `EduAdmitApplication.java`.

### 3. Deploy with Docker
```bash
cp .env.example .env
docker compose up --build -d
```
The full-stack app is served at `http://localhost:8081`.

## Running Tests

```bash
cd backend
./mvnw.cmd test   # Windows
mvn test          # Linux/macOS
```

## Demo Accounts (Password: `EduAdmit@2026`)

| Role | Email |
| --- | --- |
| Applicant | `aarav.sharma2026@student.edu` |
| Document Verifier | `dr.meera.rao@edu.in` |
| Admission Officer | `prof.deshmukh@edu.in` |
| Super Admin | `dr.kulkarni@edu.in` |

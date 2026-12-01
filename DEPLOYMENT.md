# Deployment & Production Configuration Guide — PRAYER MEETING LIVE

## 1. Architecture Overview

- **Frontend**: React, TypeScript, Tailwind CSS, Lucide Icons, Firebase Web SDK (`firebase/auth`, `firebase/firestore`)
- **Backend Server (`server.ts`)**: Express + Vite middleware serving the SPA, rate-limited `/api/admin/login` (username-to-email resolution without exposing credentials), Firebase ID token verification (`/api/admin/session`), and server-side meeting payload validation (`/api/admin/validate-meeting`)
- **Database & Security**: Cloud Firestore (`meeting_settings/main`, `admins/{uid}`) protected by `firestore.rules`

## 2. Environment Variables

Configure these variables in your runtime environment (never commit secrets):

- `ADMIN_USERNAME` — Administrator login username (default: `admin`)
- `ADMIN_EMAIL` — Email identity mapped to `ADMIN_USERNAME` in Firebase Authentication
- `ADMIN_BOOTSTRAP_PASSWORD` — Temporary initial password used solely during provisioning (`scripts/provision-admin.ts`) and first-login rotation detection
- `APPROVED_MEETING_DOMAINS` — Optional comma-separated extra HTTPS meeting hostnames (defaults to `*.zoom.us`)

## 3. Firebase Authentication & Initial Admin Provisioning

1. Open **Firebase Console -> Authentication -> Sign-in method** for project `polar-world-17c1c`.
2. Ensure **Google** is enabled (enabled by default) and enable **Email/Password** if using username/password login (`admin`).
3. Ensure your Firebase project has IAM/billing configured (Blaze / user-owned project) before running the Admin SDK provisioning script.
4. Set `ADMIN_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in your environment and run:
   ```bash
   npx tsx scripts/provision-admin.ts
   ```
5. Sign in at `/admin/login` using the provisioned credentials. On first login, the app enforces changing the bootstrap password to a strong 12+ character password before granting dashboard access.

## 4. Build & Deploy

### Build Frontend Bundle
```bash
npm run build
```

### Deploy Firestore Rules & Hosting (Firebase CLI)
```bash
firebase deploy --only firestore:rules,hosting
```

### Run Full-Stack Node Server (Cloud Run / Production Node)
```bash
npm run build
npm run start
```

## 5. Production Verification Checklist

- [ ] HTTPS enforced on all public and admin routes
- [ ] `firestore.rules` deployed and verified with `npx eslint firestore.rules`
- [ ] Email/Password provider enabled in Firebase Console (if using username/password login)
- [ ] Initial bootstrap password rotated on first administrator login
- [ ] Public landing page `/` verified to display live `/meeting_settings/main` updates without login
- [ ] Unauthenticated requests to `/admin/dashboard` redirect to `/admin/login`
- [ ] Unauthenticated requests to `/api/admin/validate-meeting` and Firestore writes return 401 / `PERMISSION_DENIED`

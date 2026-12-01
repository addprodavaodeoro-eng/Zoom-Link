# Security Specification — PRAYER MEETING LIVE

## 1. Data Invariants

1. **Singleton Configuration**: Only the document `/meeting_settings/main` may exist or be read publicly (`get` only; collection `list` is denied).
2. **Public Read-Only Boundary**: Unauthenticated visitors may only read `/meeting_settings/main`. All unauthenticated writes (`create`, `update`, `delete`) across every collection are strictly denied.
3. **Administrator Authorization**: Only verified administrators (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped admin email) may create or update `/meeting_settings/main`.
4. **Strict Zoom HTTPS Allowlist**: `zoomUrl` must strictly match `^https://([a-zA-Z0-9-]+\.)?zoom\.us/(j|wc/join|my)/[a-zA-Z0-9?=&_\-./]+$` and remain within 20–500 characters. `http://`, `javascript:`, `data:`, and arbitrary external hosts are rejected.
5. **Temporal Integrity**: `updatedAt` must always equal `request.time` (server timestamp) on every write.
6. **Privilege Escalation Prevention**: Regular users cannot create or modify `/admins/{userId}`. Existing admins updating their password-rotation state may only mutate `mustChangePassword` and `updatedAt`, preserving `role` and `email`.
7. **Schema Strictness**: Every document write is validated by `isValidMeetingSettings()` or `isValidAdminUser()` with exact `hasAll` and `hasOnly` key checks and strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Attack Vector | Expected Result |
|---|--------|---------------|-----------------|
| 1 | `/meeting_settings/main` | Unauthenticated `update` of `zoomUrl` | `PERMISSION_DENIED` |
| 2 | `/meeting_settings/main` | Authenticated non-admin `update` of `topic` | `PERMISSION_DENIED` |
| 3 | `/meeting_settings/main` | Admin `update` with `email_verified: false` spoofed token | `PERMISSION_DENIED` |
| 4 | `/meeting_settings/main` | Admin `update` injecting `javascript:alert(1)` in `zoomUrl` | `PERMISSION_DENIED` |
| 5 | `/meeting_settings/main` | Admin `update` injecting `https://zoom.us.evil.com/j/123` | `PERMISSION_DENIED` |
| 6 | `/meeting_settings/main` | Admin `update` injecting `http://us02web.zoom.us/j/123` (non-HTTPS) | `PERMISSION_DENIED` |
| 7 | `/meeting_settings/main` | Admin `update` adding ghost field `isAdminBypass: true` | `PERMISSION_DENIED` |
| 8 | `/meeting_settings/main` | Admin `update` forging past `updatedAt` timestamp | `PERMISSION_DENIED` |
| 9 | `/meeting_settings/main` | Admin `create` at rogue doc ID `/meeting_settings/evil` | `PERMISSION_DENIED` |
| 10 | `/meeting_settings/main` | Admin `update` with 500KB `topic` string (DoW poisoning) | `PERMISSION_DENIED` |
| 11 | `/admins/{attackerUid}` | Non-admin self-creating admin profile (`role: 'admin'`) | `PERMISSION_DENIED` |
| 12 | `/admins/{uid}` | Unauthenticated `get` or `list` of admin email PII | `PERMISSION_DENIED` |

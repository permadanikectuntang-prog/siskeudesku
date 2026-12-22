# Security Specification — E-ANGGARAN DESA

## 1. Data Invariants
1. Every village subcollection record (`incomes`, `financings`, `activities`, `packages`, `rab_items`, `rak_plans`, `review_notes`, `budgets`) must live under a valid `/villages/{villageId}` parent document.
2. Users cannot self-assign `super_admin` or `admin_kecamatan` roles during signup or profile updates.
3. Operators (`operator_desa`) may only mutate budgets belonging to their assigned village (`ownerUid == request.auth.uid` or `user.desaId == villageId`).
4. Viewers (`viewer`) are strictly read-only on budget data.
5. `email` and personal profile data in `/users/{userId}` are readable only by the profile owner or admins (`super_admin`, `admin_kecamatan`).
6. `audit_logs` and `parameter_logs` are append-only: no update or delete is permitted by any client role.
7. All numeric budget fields (`anggaran`, `pagu`, `volume`, `hargaSatuan`, `jumlahAnggaran`, `m1`..`m12`, `totalRak`) must be non-negative numbers.
8. All timestamps (`createdAt`, `updatedAt`) are verified against `request.time`.
9. Every `allow create` validates exact required and allowed keys (`hasAll` + `hasOnly`). Every `allow update` executes `isValid[Entity](incoming())` and restricts changed keys via `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: New user attempts `create /users/{uid}` with `{ role: "super_admin" }`.
2. **Role Tampering**: Operator attempts `update /users/{uid}` changing `role` to `"admin_kecamatan"`.
3. **Spoofed Email Unverified**: Request with `email == "permadanikectuntang@gmail.com"` but `email_verified == false`.
4. **Shadow Field Injection**: Create `rab_items` with extra ghost field `isApproved: true`.
5. **Cross-Village Mutation**: Operator of Village A attempts `update` on `/villages/villageB/rab_items/item1`.
6. **Negative Budget Poisoning**: Create `incomes` with `anggaran: -5000000`.
7. **Orphan Subcollection Write**: Create `rab_items` under a non-existent `/villages/ghost-id`.
8. **Audit Log Deletion**: Any user attempts `delete /audit_logs/log1`.
9. **Audit Log Forgery**: Operator attempts `create /audit_logs/log2` with `userId` set to another UID.
10. **Viewer Write Attempt**: Viewer attempts `create /villages/{id}/activities/act1`.
11. **Oversized ID Poisoning**: Document creation with 200-character document ID.
12. **Client Timestamp Spoofing**: Create `villages` with backdated client `createdAt`.

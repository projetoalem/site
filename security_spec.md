# Security Specification & Payload-First TDD — Além do Recreio CMS

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any path outside `site_settings`, `menus`, `pages`, `vivencias`, `contact_messages`, and `admins` is unconditionally denied (`allow read, write: if false`).
2. **Verified Admin Gate**: Administrative mutations (`site_settings`, `menus`, `pages`, `vivencias`, `admins`) require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrap admin email (`hugoderllyarly@gmail.com`) or membership in `/admins/$(request.auth.uid)`.
3. **Draft Content Isolation**: Unauthenticated or non-admin visitors can ONLY `get` or `list` `pages` and `vivencias` where `resource.data.status == 'published'`, and `menus` where `resource.data.visible == true`.
4. **PII Isolation (`contact_messages`)**: Public visitors can only `create` messages with `status == 'new'` and `createdAt == request.time`. Reading, listing, updating, or deleting messages is restricted strictly to verified admins.
5. **No Self-Privilege Escalation**: Non-admin users cannot write to `/admins/{uid}`, and `authorId`/`updatedBy`/`addedBy` must match `request.auth.uid` on creation.
6. **Immutable Creation Metadata**: `createdAt` and `authorId` (or `addedBy`) cannot be mutated on `update`; `updatedAt` and `createdAt` must equal `request.time`.
7. **Strict Key & Size Boundaries**: Every write validates required + allowed keys (`hasAll` + `hasOnly`) and strict `.size()` bounds on strings and arrays (`blocks.size() <= 20`).

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Settings Hijack**: `UPDATE /site_settings/global` with `{ siteName: "Hacked" }` without auth -> `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: `CREATE /pages/evil` where `token.email == 'hugoderllyarly@gmail.com'` and `token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Self-Promotion to Admin**: `CREATE /admins/attackerUid` by non-admin authenticated user `{ email: "attacker@example.com", role: "admin" }` -> `PERMISSION_DENIED`.
4. **Draft Page Scraping via List**: `LIST /pages` without `where('status', '==', 'published')` by anonymous visitor -> `PERMISSION_DENIED`.
5. **Hidden Menu Leakage**: `GET /menus/secretItem` where `visible == false` by anonymous visitor -> `PERMISSION_DENIED`.
6. **Contact Message PII Leak**: `LIST /contact_messages` or `GET /contact_messages/msg1` by non-admin user -> `PERMISSION_DENIED`.
7. **Contact Message Pre-Marked Read**: `CREATE /contact_messages/msg1` with `status: 'read'` instead of `'new'` -> `PERMISSION_DENIED`.
8. **Shadow Field Injection**: `CREATE /menus/item1` by admin including extra ghost field `isSystem: true` -> `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: `CREATE /pages/` + 500-char ID or invalid characters `../admin` -> `PERMISSION_DENIED`.
10. **Denial-of-Wallet Oversized Payload**: `CREATE /vivencias/v1` with `body` > 10,000 chars or `blocks` array > 20 items -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: `CREATE /pages/p1` by admin with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
12. **Immutable Author Override**: `UPDATE /pages/p1` by admin changing `authorId` or `createdAt` -> `PERMISSION_DENIED`.

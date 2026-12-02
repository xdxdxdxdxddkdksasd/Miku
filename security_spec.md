# Security Specification — Клан «Микуево»

## 1. Data Invariants
1. A recruitment ticket (`/tickets/{ticketId}`) can only be created by an email-verified authenticated user (`request.auth.token.email_verified == true`) with `applicantUid == request.auth.uid`, initial `status == 'pending'`, empty verdict fields (`assignedClan == ''`, `decisionNote == ''`, `reviewedByUid == ''`, `reviewedByName == ''`), and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
2. Tickets contain PII (`applicantEmail`, `contact`); `get` and `list` access is restricted strictly to the ticket owner (`applicantUid == request.auth.uid`) or verified Clan Officers (`isOfficer()`).
3. Applicants cannot self-accept or self-reject their own ticket, cannot forge `reviewedByUid`, and cannot modify profile fields once status leaves `'pending'` (they may only toggle their `notifyByEmail` preference while all verdict/status fields remain unchanged).
4. Only verified Clan Officers (bootstrapped head admin `likermslama@gmail.com` or members of `/admins/{uid}`) may transition ticket status (`pending` -> `in_review` -> `accepted` | `rejected`), set `assignedClan`, and write `decisionNote`.
5. Ticket messages (`/tickets/{ticketId}/messages/{messageId}`) enforce the Master Gate: parent ticket `/tickets/{ticketId}` must exist, `senderUid == request.auth.uid`, `ticketApplicantUid` must match the parent ticket's `applicantUid`, and `senderRole` must match whether the sender is an officer or the applicant.
6. Self-assigned roles are forbidden: `/admins/{uid}` writes are restricted exclusively to verified Clan Officers, with `uid` matching the document path.
7. Public staff cards (`/staff/{memberId}`) contain no PII (no emails/UIDs exposed as contacts) and are publicly readable, while creates/updates/deletes require `isOfficer()` and strict schema validation.
8. Snake leaderboard scores (`/snakeScores/{uid}`) are scoped per authenticated user (`uid == request.auth.uid`), monotonically enforce `score >= existing().score` on update, and only expose public nicknames and game stats.
9. Miku fun facts (`/funFacts/{factId}`) are publicly readable for display at the top of the portal, while creates/updates/deletes require `isOfficer()`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/tickets/t1` without `request.auth`.
2. **Unverified Email Spoof**: Creating or reading `/tickets/t1` as `likermslama@gmail.com` with `email_verified: false`.
3. **Identity Spoofing on Create**: Creating `/tickets/t1` with `applicantUid: "other_user_uid"` != `request.auth.uid`.
4. **Pre-Accepted Ticket Creation**: Creating `/tickets/t1` with `status: "accepted"` and `assignedClan: "Основа"`.
5. **Shadow Ghost Field Injection**: Creating `/tickets/t1` with an extra undeclared field `isAdmin: true`.
6. **Self-Acceptance Escalation**: Applicant updating their own `/tickets/t1` to set `status: "accepted"`.
7. **Post-Verdict Tampering**: Applicant updating `/tickets/t1` after `status` is `"rejected"` or `"accepted"`.
8. **Cross-User PII Read (`get`)**: Non-officer User B reading User A's `/tickets/t1`.
9. **Blanket List Scraping (`list`)**: Non-officer User B querying `/tickets` without `where('applicantUid', '==', uid)`.
10. **ID Poisoning / Resource Exhaustion**: Writing to `/tickets/invalid$id!@#` or injecting a 5KB `callsign` string.
11. **Timestamp Forgery**: Creating `/tickets/t1` with a backdated client timestamp instead of `request.time`.
12. **Self-Admin Promotion**: Non-officer User B writing `/admins/{userB_uid}` to grant themselves officer rights.

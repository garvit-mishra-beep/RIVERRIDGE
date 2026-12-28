# KNOWN_LIMITATIONS — Prototype Constraints & Operational Boundaries

> **Classification:** RELEASE VERIFIED (Phase 19)  
> **Canonical Document:** `docs/17-governance/KNOWN_LIMITATIONS.md`  
> **Requirement Traceability:** Section 19

---

## 1. Documented Prototype & Operational Boundaries

1. **Simulated Payments**: Payment methods (Card, UPI, COD) operate against deterministic local simulation endpoints (`POST /api/v1/customer/payment/:checkoutId`); zero live payment gateway charges occur.
2. **Simulated Logistics**: Carrier dispatch and shipment tracking milestones are stored locally in PostgreSQL without external courier webhooks.
3. **Simulated Messaging**: Operational alerts, emails, and notifications remain in-database without external SMTP or SMS dispatch.
4. **Local Native Windows Execution Boundary**: Platform targets native Windows (`Node v26.13.1`, `pnpm 12.23.0`, `PostgreSQL 19` on `5433`). Cloud deployment, Docker containers, and public internet exposure are outside scope.
5. **Local HTTP Cookie Configuration (`COOKIE_SECURE=false`)**: Because local Wi-Fi Storefront demonstration runs over plain HTTP (`http://<LAN-IP>:3000`), `COOKIE_SECURE` defaults to `"false"` so LAN browsers preserve `HttpOnly` session and CSRF cookies. Enable `COOKIE_SECURE="true"` only behind a local TLS reverse proxy.
6. **Windows PostgreSQL Service Bind & Firewall Scope**: All Express API (`127.0.0.1:5000`) and Worker Portal (`127.0.0.1:3001`) listeners strictly enforce host loopback. The native Windows PostgreSQL 19 service installation listens on `0.0.0.0:5433` at the OS service socket layer unless restricted in `postgresql.conf`, while `DATABASE_URL` connects exclusively via `127.0.0.1:5433`. Inbound mobile Wi-Fi access to TCP port `3000` may require a one-time Administrator Windows Firewall allow rule for private networks.
7. **Host Physical Security**: Physical access to the unlocked presenter laptop grants local loopback access to Port `3001` (subject to Worker Argon2id login & RBAC).
8. **External Mobile Device & Owner Signoff Pending**: LAN Storefront HTTP login, cookies, and isolation were verified directly against the active Wi-Fi interface (`192.168.29.189:3000`); final walkthrough on a separate physical smartphone and owner visual/business sign-off remain pending (`P19-AC-075`–`077`).

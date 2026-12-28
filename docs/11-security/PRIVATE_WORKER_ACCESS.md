# PRIVATE_WORKER_ACCESS — Loopback Isolation, Proxy Guards & Workstation Gates

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/11-security/PRIVATE_WORKER_ACCESS.md`  
> **Requirement Traceability:** DEC-002, SEC-001, Section 3.3

---

## 1. Multi-Barrier Private Access Architecture

To guarantee that the private worker portal and internal APIs can never be reached or attacked from local Wi-Fi / LAN devices, the platform implements three concentric security barriers:

```text
[ Incoming Request from LAN (e.g. 192.168.1.100) ]
       │
       ▼
[ BARRIER 1: OS Network Interface Binding ]
  - Port 3001 (Worker Portal): Bound strictly to 127.0.0.1. Packets from 192.168.1.100 are rejected by OS TCP stack.
  - Port 5000 (Express API): Bound strictly to 127.0.0.1. Packets from LAN are dropped.
       │
       ▼ (Traffic arriving on Port 3000 Storefront)
[ BARRIER 2: Storefront BFF Proxy Route Allowlist ]
  - Proxy evaluates requested path.
  - If path starts with `/api/v1/worker/*` or `/api/v1/admin/*`, proxy returns immediate 403 Forbidden.
  - Does NOT forward packet to Express.
       │
       ▼ (Traffic originating on Host Loopback)
[ BARRIER 3: Express Ingress Loopback Guard ]
  - Express middleware inspects socket remote address.
  - For all `/api/v1/worker/*` routes, asserts `ip === '127.0.0.1' || ip === '::1'`.
  - Non-loopback requests rejected with 403 Forbidden and logged as security alerts.
```

---

## 2. Workstation Security Assumptions & Physical Access Limitations

1. **Host Presenter Trust Model & Console Access Limitations**:
   Loopback interface isolation (`127.0.0.1`) strictly prevents inbound TCP connections from remote devices on the local Wi-Fi or LAN. However, loopback isolation is an OS network-boundary protection, **not a physical security control**. Any individual with physical access to the presenter's unlocked laptop keyboard, mouse, or console can navigate to `http://127.0.0.1:3001` and reach the worker portal login screen.

2. **Demonstration Safeguards & Operator Protocols**:
   - **Presenter Custody**: The workstation must remain under the continuous direct custody and visual oversight of the authorized demonstration operator.
   - **Dedicated Demonstration Windows Profile**: The demonstration runs within a dedicated, restricted local Windows user profile without background administrative services.
   - **Screen Lock Policy**: The Windows session must be locked (`Win + L`) whenever the presenter steps away from the laptop.
   - **Mandatory Credential Gate**: Reaching the worker portal login screen at `http://127.0.0.1:3001` provides zero access to ERP data or actions. The user must authenticate with a valid worker email and password (hashed with Argon2id).
   - **Independent Secret Isolation**: Worker session cookies (`rr_wrk_sid`) use a dedicated cryptographic secret (`WORKER_SESSION_SECRET`) that is physically isolated from the customer storefront cookie (`rr_cus_sid`) secret.
   - **Administrative Destructive Action Gate**: Critical actions such as the demo database reset (`POST /api/v1/worker/admin/demo-reset`) require explicit password re-verification and are strictly restricted to the `OWNER` role (`Meera Patel`).

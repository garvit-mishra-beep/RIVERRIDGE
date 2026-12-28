# LOCAL_NETWORK_ACCESS — Trusted LAN Configuration & BFF Proxy Topology

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/15-deployment/LOCAL_NETWORK_ACCESS.md`  
> **Requirement Traceability:** DEC-002, DEC-020, Section 10.4

---

## 1. Network Topology Configuration

During executive brand-approval demonstrations, the platform runs in a dual-device configuration:
- **Presenter Laptop (Host)**: Runs all local services; presenter operates the Worker Portal at `http://127.0.0.1:3001`.
- **Brand Owner Smartphone (Client)**: Connects via Wi-Fi to `http://<Laptop-LAN-IP>:3000` to experience the public D2C Storefront.

---

## 2. Step-by-Step Setup Instructions

1. **Identify Host LAN IP Address**:
   Open PowerShell on the laptop and execute:
   ```powershell
   (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Wi-Fi*").IPAddress
   # Example output: 192.168.1.45
   ```
2. **Verify Port Bindings**:
   - `Storefront (Port 3000)`: Binds to `0.0.0.0` (all interfaces).
   - `Worker Portal (Port 3001)`: Binds strictly to `127.0.0.1` (loopback).
   - `Express API (Port 5000)`: Binds strictly to `127.0.0.1` (loopback).
   - `PostgreSQL (Port 5432)`: Binds strictly to `127.0.0.1` (loopback).
3. **Connect Smartphone**:
   - Connect smartphone to the same local Wi-Fi router.
   - Open mobile browser and navigate to: `http://192.168.1.45:3000`.
   - The mobile browser interacts seamlessly with the Storefront because all API calls are routed through the same-origin Next.js BFF proxy (`http://192.168.1.45:3000/api/proxy/*`).
   - The BFF proxy enforces an explicit method-and-route allowlist (covering public catalog, customer auth, cart, addresses, wishlist, reviews, orders, checkout, returns) and unconditionally drops all `/api/v1/worker/*` and `/api/v1/admin/*` paths with `403 Forbidden`.
4. **Verify Boundary Isolation from Smartphone**:
   - Attempt to open `http://192.168.1.45:3001` in the mobile browser.
   - **Assertion**: Connection times out or is refused (OS rejects packets arriving on non-loopback interface).
   - Attempt to open `http://192.168.1.45:5000/api/v1/public/health`.
   - **Assertion**: Connection refused (Express API bound to 127.0.0.1).
   - Attempt to forward worker path via storefront proxy: `GET http://192.168.1.45:3000/api/proxy/api/v1/worker/dashboard/overview`.
   - **Assertion**: Returns immediate `403 Forbidden` from BFF proxy.

---

## 3. Workstation Physical Access & Demonstration Security Assumptions

While loopback binding (`127.0.0.1`) guarantees cryptographic and OS TCP-layer isolation against LAN devices, it does not defend against individuals with direct physical access to the presenter's laptop keyboard and mouse. 

The demonstration operating security model requires:
1. **Presenter Custody**: The laptop must remain in the physical custody and control of the presenter throughout the demonstration.
2. **Dedicated User Account**: The laptop operates in a dedicated, non-administrative Windows demonstration profile with screen lock timeout set to 5 minutes.
3. **Application Credential Gate**: The Worker Portal on `http://127.0.0.1:3001` requires explicit multi-character password authentication for Owner (`Meera Patel`) and departmental accounts; presence on the local console does not grant unauthenticated access.
4. **Protected Administrative Operations**: Demonstration database reset and financial recalculations require explicit confirmation modals with password re-entry.

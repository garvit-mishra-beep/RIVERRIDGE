# WORKER_DASHBOARD — Executive Overview, KPIs & Real-Time Charts

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/07-worker/WORKER_DASHBOARD.md`  
> **Requirement Traceability:** DEC-012, Section 5

---

## 1. Dashboard Metrics & Components (Referencing `worker-dashboard.png`)

1. **Top Metric Cards (KPIs)**:
   - Total Revenue: Dynamic sum of all delivered orders (`₹4,82,500`), sparkline trend.
   - Total Orders: Count of all processed retail orders (`342`), percentage vs previous month.
   - Available Stock: Real-time available saleable units (`12,480`), count of products (`60`).
   - Active Production: Count of running factory batches (`8`), batches due this week (`4`).
2. **Sales Performance Chart**:
   - Recharts bar chart showing monthly revenue across 6 months in Deep Burgundy (`#7A1C30`).
3. **In-Production Highlight Card**:
   - Displays Summer Collection Batch B-1042: 72% progress bar, due date 24 Nov 2026, 1,200 units.
4. **Recent Orders Table**:
   - Live queue with order ID (#RR-1042 to #RR-1039), customer name, amount, status badge, placed date.
5. **Inventory Allocation Donut Chart**:
   - 12,480 Total Units partitioned into Wholesale (40% - 4,992), Online (35% - 4,368), Shared (25% - 3,120).

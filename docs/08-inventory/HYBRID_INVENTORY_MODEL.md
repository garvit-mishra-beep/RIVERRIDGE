# HYBRID_INVENTORY_MODEL — Three-Pool Allocation, State Definitions & Math Invariants

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/08-inventory/HYBRID_INVENTORY_MODEL.md`  
> **Requirement Traceability:** DEC-003, Section 6.1, Section 7

---

## 1. Precise Inventory State Definitions

The platform rigorously distinguishes **eight mutually exclusive and reconciled inventory states**:

| Inventory State | Scope & Physical Location | Lifecycle Meaning & Invariants |
|---|---|---|
| **Physical On-Hand** (`on_hand`) | Main Warehouse Racks/Bins | Actual finished garments physically present in the facility. Equals sum of Wholesale + Online + Shared allocations. |
| **Temporary Reserved** (`reserved`)| Main Warehouse Racks/Bins | Units locked during an active customer checkout session. Held for 15 minutes TTL (`PROPOSED-DEMO-RULE`). Still physically on-hand. |
| **Committed** (`committed`) | Packing Benches / Ready to Dispatch | Units tied to confirmed, paid retail or wholesale orders awaiting courier dispatch. Still physically on-hand. |
| **Available** (`available`) | Virtual / Channel Projection | Units eligible for immediate purchase: $\text{available}_p = \text{on\_hand}_p - \text{reserved}_p - \text{committed}_p$. Must be $\ge 0$. |
| **Dispatched** (`dispatched`) | Carrier Vehicle / In Transit | Units handed over to courier. Physical on-hand and committed counters are decremented simultaneously upon dispatch. |
| **Returned** (`returned`) | Courier Return In-Transit | Garments sent back by customer following an authorized return request. In transit back to facility. |
| **Quarantined** (`quarantine`) | Dedicated Quarantine Depot | Returned garments or newly received fabric rolls physically received but awaiting quality audit. **Cannot be sold.** |
| **Damaged / Scrapped** (`damaged`) | Scrap Holding Area | Garments failing return QC or manufacturing inspection. Written off to textile downcycling. Permanently non-saleable. |

---

## 2. Mathematical Allocation Equations & Invariants

For each SKU at a specific warehouse:

$$\text{Total Physical On-Hand} = \text{on\_hand}_{\text{wholesale}} + \text{on\_hand}_{\text{online}} + \text{on\_hand}_{\text{shared}}$$

For each individual pool $p \in \{\text{wholesale}, \text{online}, \text{shared}\}$:

$$\text{available}_p = \text{on\_hand}_p - \text{reserved}_p - \text{committed}_p$$

### Non-Negative Invariant:
$$\text{available}_p \ge 0 \quad \forall p \in \{\text{wholesale}, \text{online}, \text{shared}\}$$

### Channel Visibility Formulas:
- **Customer Storefront Visible Stock**: $\text{available}_{\text{online}} + \text{available}_{\text{shared}}$
- **Wholesale Order Visible Stock**: $\text{available}_{\text{wholesale}} + \text{available}_{\text{shared}}$

> **ZERO DOUBLE COUNTING GUARANTEE:**  
> The Shared pool is a single physical inventory balance. When a retail customer reserves a unit from the Shared pool, that unit is immediately subtracted from both the retail and wholesale available views. It is mathematically impossible for the same shared unit to be purchased simultaneously by two channels.

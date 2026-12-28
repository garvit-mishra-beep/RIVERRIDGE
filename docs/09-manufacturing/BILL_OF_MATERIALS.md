# BILL_OF_MATERIALS — Master & Variant BOMs, Components & Yields

> **Classification:** CONFIRMED-PROTOTYPE & PROPOSED-DEMO-RULE  
> **Canonical Document:** `docs/09-manufacturing/BILL_OF_MATERIALS.md`  
> **Requirement Traceability:** DEC-008, Section 7.3, Section 8

---

## 1. Concrete BOM Specification & Wastage Policy

> **PROVISIONAL POLICY NOTICE (PROPOSED-DEMO-RULE):**  
> The 5.0% fabric cutting wastage allowance and 24-minute standard labour minutes are provisional demonstration defaults to provide coherent simulation data. Actual industrial factory wastage standards, lay plan cut yields, and piece-rate labour values are subject to confirmation by the brand owner following the demonstration.

### BOM-0012-V1: Classic Oxford Shirt (Size M - Optical White)

| Component Item | Raw Material Master ID | Specification Details | Base Qty | Unit | Wastage Allowance | Effective BOM Qty | Unit Cost (Paise) | Line Cost (Paise) |
|---|---|---|---|---|---|---|---|---|
| **Body Fabric** | `MAT-FAB-OXF-WHT` | 100% Giza Cotton Oxford 60s | 1.800 | Meters | +5.0% Additive | 1.890 Meters | 22,000 (₹220.00/m) | 41,580 (₹415.80) |
| **Buttons** | `MAT-TRM-BTN-MOP` | Mother-of-Pearl 11mm 4-hole | 8 | Pieces | 0.0% | 8 Pieces | 500 (₹5.00/ea) | 4,000 (₹40.00) |
| **Sewing Thread**| `MAT-TRM-THD-WHT` | 40/2 Mercerized Cotton Thread | 120.000 | Meters | +5.0% Additive | 126.000 Meters | 10 (₹0.10/m) | 1,260 (₹12.60) |
| **Interfacing** | `MAT-TRM-INT-FUS` | Fusible Collar Interfacing | 0.250 | Meters | +2.0% Additive | 0.255 Meters | 8,000 (₹80.00/m) | 2,040 (₹20.40) |
| **Brand Label** | `MAT-ACC-LBL-MAIN`| High-Density Woven Neck Label | 1 | Piece | 0.0% | 1 Piece | 800 (₹8.00/ea) | 800 (₹8.00) |
| **Size Label** | `MAT-ACC-LBL-SZM` | Woven Size "M" Loop Label | 1 | Piece | 0.0% | 1 Piece | 300 (₹3.00/ea) | 300 (₹3.00) |
| **Packaging Box**| `MAT-PKG-BOX-RGD` | Rigid Matte Black Gift Box | 1 | Piece | 0.0% | 1 Piece | 8,000 (₹80.00/ea) | 8,000 (₹80.00) |
| **TOTAL MATERIAL**| - | - | - | - | - | - | - | **57,980 (₹579.80)** |

---

## 2. Direct Labour & Overhead Cost Estimates

- Direct Labour (24 mins @ ₹300/hr standard factory rate): ₹120.00 (12,000 paise).
- Allocated Factory Overhead (cutting table depreciation, steam pressing electricity): ₹40.00 (4,000 paise).
- **Total Estimated Batch Cost per Garment**: ₹739.80 (73,980 paise).
- **Retail Selling Price (PDP)**: ₹3,490.00 (349,000 paise).
- **Estimated Gross Margin**: 78.8%.

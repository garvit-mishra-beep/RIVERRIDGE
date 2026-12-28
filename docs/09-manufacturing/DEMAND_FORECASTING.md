# DEMAND_FORECASTING — Rule-Based Forecasting & Reorder Thresholds

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/09-manufacturing/DEMAND_FORECASTING.md`  
> **Requirement Traceability:** Section 7.4

---

## 1. Forecasting Logic

- **Deterministic Moving Averages**: Computes 30-day, 60-day, and 90-day rolling average daily sales.
- **Seasonal Buffer**: Incorporates a 1.25x multiplier for pre-seeded festive months (October/November).
- **Zero Black-Box AI**: The prototype relies strictly on transparent mathematical formulas; complex machine learning models are explicitly deferred.

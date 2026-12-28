# IMPLEMENTATION_PROTOCOL — Mandatory Engineering Verification Protocol

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/13-development/IMPLEMENTATION_PROTOCOL.md`  
> **Requirement Traceability:** DEC-021, DEC-022, Section 17

---

## 1. Standard Phase Delivery Cycle

For every development phase (01 to 19):
1. **Pre-Flight**: Read `docs/phases/PHASE_XX.md`, verify prerequisites, and confirm clean git state.
2. **Implementation**: Execute scoped files only; respect module boundaries and forbidden technologies.
3. **Automated Verification**: Run linting, typechecking, and domain test suites.
4. **Manual Verification**: Execute explicit manual test steps.
5. **Phase Report**: Write `docs/phases/reports/PHASE_XX_REPORT.md` with factual test outputs.
6. **Authorization Gate**: **STOP and await explicit user approval before proceeding to the next phase.**

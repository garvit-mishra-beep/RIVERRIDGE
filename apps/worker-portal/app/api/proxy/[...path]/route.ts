import { NextRequest, NextResponse } from "next/server";
import {
  isCookieSecureEnabled,
  rewriteSetCookieForLocalHttp,
  validateWorkerOrigin,
} from "@riverridge/configuration";

const getApiBaseUrl = () => process.env.API_URL || "http://127.0.0.1:5000";

// Explicit method-and-route allowlist registry for Worker Portal
// Deny-by-default policy: Only paths matching exact regex patterns below are forwarded.
const ALLOWLIST_RULES: Array<{ method: string; pattern: RegExp }> = [
  // 1. Health & CSRF
  { method: "GET", pattern: /^\/api\/v1\/public\/health$/ },
  { method: "GET", pattern: /^\/api\/v1\/public\/csrf-token$/ },

  // 2. Worker Auth Routes
  { method: "POST", pattern: /^\/api\/v1\/worker\/auth\/login$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/auth\/logout$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/auth\/me$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/auth\/password$/ },

  // 3. Worker Administration Routes (OWNER / WORKERS_MANAGE)
  { method: "GET", pattern: /^\/api\/v1\/worker\/admin\/workers$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/admin\/workers$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/admin\/workers\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/admin\/workers\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/admin\/workers\/[a-zA-Z0-9_-]+\/status$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/admin\/workers\/[a-zA-Z0-9_-]+\/reset-password$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/admin\/workers\/[a-zA-Z0-9_-]+\/revoke-sessions$/,
  },

  // 4. Role & Permission Management
  { method: "GET", pattern: /^\/api\/v1\/worker\/admin\/roles$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/admin\/roles$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/admin\/roles\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/worker\/admin\/roles\/[a-zA-Z0-9_-]+\/permissions$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/admin\/permissions$/ },

  // 5. Worker Dashboard & Operational Analytics (Phase 08)
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/summary$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/sales$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/inventory$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/production$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/recent-orders$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/alerts$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/dashboard\/alerts\/[a-zA-Z0-9_-]+\/acknowledge$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/dashboard\/search$/ },

  // 6. Worker Catalogue Administration Routes (Phase 09)
  { method: "GET", pattern: /^\/api\/v1\/public\/media\/[a-zA-Z0-9_-]+$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/overview$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/audit$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/products$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/products$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/products\/bulk$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/duplicate$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/readiness$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/submit-approval$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/publish$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/unpublish$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/archive$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/variants$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/variants$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/variants\/generate$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/variants\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/variants\/[a-zA-Z0-9_-]+\/retail-price$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/variants\/[a-zA-Z0-9_-]+\/wholesale-price$/,
  },
  {
    method: "PUT",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/variants\/[a-zA-Z0-9_-]+\/wholesale-price$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/media$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/media\/reorder$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/media\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "DELETE",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/media\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/catalogue\/media\/[a-zA-Z0-9_-]+\/file$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/categories$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/categories$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/categories\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/attributes$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/catalogue\/attributes\/colors$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/attributes\/colors\/[a-zA-Z0-9_-]+\/status$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/catalogue\/attributes\/sizes$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/attributes\/sizes\/[a-zA-Z0-9_-]+\/status$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/size-guides$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/size-guides$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/size-guides\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/collections$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/collections$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/catalogue\/collections\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/collections\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PUT",
    pattern:
      /^\/api\/v1\/worker\/catalogue\/collections\/[a-zA-Z0-9_-]+\/products$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/merchandising$/ },
  { method: "PUT", pattern: /^\/api\/v1\/worker\/catalogue\/merchandising$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/catalogue\/coupons$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/catalogue\/coupons$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/catalogue\/coupons\/[a-zA-Z0-9_-]+$/,
  },

  // 7. Worker Inventory & Warehouse Management Routes (Phase 10)
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/overview$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/stock$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/inventory\/stock\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/inventory\/stock\/[a-zA-Z0-9_-]+\/threshold$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/inventory\/pools\/transfer$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/reallocations$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/reallocations\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/reallocations\/[a-zA-Z0-9_-]+\/reject$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/transfers$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/inventory\/transfers$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+\/submit$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+\/dispatch$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+\/receive$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/transfers\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/adjustments$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/inventory\/adjustments$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/adjustments\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/adjustments\/[a-zA-Z0-9_-]+\/reject$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/inventory\/adjustments\/[a-zA-Z0-9_-]+\/reverse$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/counts$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/inventory\/counts$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/inventory\/counts\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/inventory\/counts\/[a-zA-Z0-9_-]+\/items$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/inventory\/counts\/[a-zA-Z0-9_-]+\/submit$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/inventory\/counts\/[a-zA-Z0-9_-]+\/approve$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/movements$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/reservations$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/alerts$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/inventory\/reports$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/warehouses$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/warehouses$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/warehouses\/[a-zA-Z0-9_-]+$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/warehouses\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/warehouses\/[a-zA-Z0-9_-]+\/zones$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/warehouses\/zones\/[a-zA-Z0-9_-]+$/,
  },

  // 8. Worker Retail Fulfilment, Wholesale & After-Sales Routes (Phase 11)
  { method: "GET", pattern: /^\/api\/v1\/worker\/fulfilment\/orders$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/fulfilment\/orders\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/fulfilment\/orders\/[a-zA-Z0-9_-]+\/pick-pack$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/fulfilment\/orders\/[a-zA-Z0-9_-]+\/dispatch$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/fulfilment\/orders\/[a-zA-Z0-9_-]+\/cod-collect$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/fulfilment\/orders\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/fulfilment\/shipments\/[a-zA-Z0-9_-]+\/deliver$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/wholesale\/buyers$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/wholesale\/buyers$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/wholesale\/orders$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/wholesale\/orders$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/wholesale\/orders\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/wholesale\/orders\/[a-zA-Z0-9_-]+\/confirm$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/wholesale\/orders\/[a-zA-Z0-9_-]+\/dispatch$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/wholesale\/orders\/[a-zA-Z0-9_-]+\/payment$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/wholesale\/orders\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/returns$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+\/reject$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+\/receive$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+\/inspect$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/returns\/[a-zA-Z0-9_-]+\/refund$/,
  },

  // 9. Suppliers, Raw Materials & Procurement (Phase 12)
  { method: "GET", pattern: /^\/api\/v1\/worker\/suppliers$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/suppliers$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/suppliers\/[a-zA-Z0-9_-]+$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/suppliers\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/worker\/suppliers\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/worker\/suppliers\/[a-zA-Z0-9_-]+\/materials$/,
  },

  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/raw-materials$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/batches$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/rolls$/ },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/rolls\/lookup\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/dye-lots$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/movements$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/raw-materials\/reservations$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/raw-materials\/reservations$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/reservations\/[a-zA-Z0-9_-]+\/release$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/transfers$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/raw-materials\/transfers$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/transfers\/[a-zA-Z0-9_-]+\/receive$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/adjustments$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/raw-materials\/adjustments$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/adjustments\/[a-zA-Z0-9_-]+\/approve$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/raw-materials\/counts$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/raw-materials\/counts$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/counts\/[a-zA-Z0-9_-]+\/reconcile$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/raw-materials\/supplier-returns$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/raw-materials\/supplier-returns$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/supplier-returns\/[a-zA-Z0-9_-]+\/dispatch$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/raw-materials\/[a-zA-Z0-9_-]+\/planning-snapshot$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/raw-materials\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/worker\/raw-materials\/[a-zA-Z0-9_-]+$/,
  },

  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/dashboard$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/requisitions$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/procurement\/requisitions$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/requisitions\/[a-zA-Z0-9_-]+\/submit$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/requisitions\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/requisitions\/[a-zA-Z0-9_-]+\/reject$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/rfqs$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/procurement\/rfqs$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/quotations$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/procurement\/quotations$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/procurement\/quotations\/compare$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/procurement\/purchase-orders$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/procurement\/purchase-orders$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+\/submit$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "PATCH",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+\/amend$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/receipts$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/purchase-orders\/[a-zA-Z0-9_-]+\/receive$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/inspections$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/inspections\/batches\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/procurement\/invoices$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/procurement\/invoices$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/procurement\/invoices\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/procurement\/invoices\/[a-zA-Z0-9_-]+\/pay$/,
  },

  // 10. Product Engineering, BOM, Routing, Tech Packs & Costing (Phase 13)
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/dashboard$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/boms$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/engineering\/boms$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/boms\/compare$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/engineering\/boms\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/boms\/[a-zA-Z0-9_-]+\/revisions$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-versions\/[a-zA-Z0-9_-]+\/components$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-components\/[a-zA-Z0-9_-]+\/overrides$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-versions\/[a-zA-Z0-9_-]+\/submit$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-versions\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-versions\/[a-zA-Z0-9_-]+\/explode$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/worker\/engineering\/bom-versions\/[a-zA-Z0-9_-]+\/cost$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/engineering\/where-used\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/substitutions$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/engineering\/substitutions$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/substitutions\/[a-zA-Z0-9_-]+\/approve$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/ecrs$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/engineering\/ecrs$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/engineering\/ecrs\/[a-zA-Z0-9_-]+\/execute$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/engineering\/routes$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/engineering\/routes$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/routes\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/engineering\/technical-packs$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/engineering\/technical-packs$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/engineering\/technical-packs\/[a-zA-Z0-9_-]+\/approve$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/engineering\/readiness\/[a-zA-Z0-9_-]+$/,
  },

  // 11. Intelligent Production Planning, MRP & Production Order Release (Phase 14)
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/dashboard$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/demand$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/runs$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/planning\/runs$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/planning\/runs\/[a-zA-Z0-9_-]+\/approve$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/recommendations$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/planning\/recommendations\/[a-zA-Z0-9_-]+\/override$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/capacity$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/planning\/calendars$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/planning\/orders$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/planning\/orders\/release$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/planning\/orders\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/planning\/orders\/[a-zA-Z0-9_-]+\/handoff$/,
  },

  // 12. Manufacturing Execution System (MES) & Quality & FG Receipts (Phase 15)
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/dashboard$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/orders$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/mes\/orders\/[a-zA-Z0-9_-]+\/readiness$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/orders\/[a-zA-Z0-9_-]+\/start$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/orders\/[a-zA-Z0-9_-]+\/close$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/batches$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/batches$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/mes\/batches\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/batches\/[a-zA-Z0-9_-]+\/work-orders$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/mes\/batches\/[a-zA-Z0-9_-]+\/traceability$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/batches\/[a-zA-Z0-9_-]+\/cost$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/work-orders$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/work-orders\/[a-zA-Z0-9_-]+\/start$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/work-orders\/[a-zA-Z0-9_-]+\/pause$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/work-orders\/[a-zA-Z0-9_-]+\/resume$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/work-orders\/[a-zA-Z0-9_-]+\/output$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/wip\/transfer$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/materials\/issues$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/materials\/issue$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/materials\/consume$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/materials\/return$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/cutting$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/bundles$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/bundles$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/bundles\/[a-zA-Z0-9_-]+\/split$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/bundles\/merge$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/remnants$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/workforce$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/workforce\/assign$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/mes\/machines$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/machines\/assign$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/machines\/downtime$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/mes\/machines\/maintenance$/,
  },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/mes\/machines\/maintenance\/[a-zA-Z0-9_-]+\/complete$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/exceptions$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/quality\/inspections$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/quality\/rework$/ },
  {
    method: "POST",
    pattern:
      /^\/api\/v1\/worker\/mes\/quality\/rework\/[a-zA-Z0-9_-]+\/reinspect$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/packaging$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/mes\/receipts$/ },

  // 13. Finance, Double-Entry Accounting, Cost Layers & BI Analytics (Phase 16)
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/policies$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/accounts$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/accounts$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/journals$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/journals$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/finance\/journals\/[a-zA-Z0-9_-]+\/post$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/finance\/journals\/[a-zA-Z0-9_-]+\/reverse$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/statements$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/periods$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/periods$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/finance\/periods\/[a-zA-Z0-9_-]+\/close$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/expenses$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/expenses$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/finance\/expenses\/[a-zA-Z0-9_-]+\/approve$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/budgets$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/budgets\/variance$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/valuation$/ },
  { method: "POST", pattern: /^\/api\/v1\/worker\/finance\/cost-layers$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/worker\/finance\/cost-layers\/consume$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/receivables$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/payables$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/finance\/profitability$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/finance\/analytics\/executive$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/worker\/finance\/export\/trial-balance\.csv$/,
  },

  // 14. Security Audit & Compliance Logs (Phase 17)
  { method: "GET", pattern: /^\/api\/v1\/worker\/audit\/logs$/ },
  { method: "GET", pattern: /^\/api\/v1\/worker\/audit\/export\.csv$/ },
];

function isAllowlisted(method: string, path: string): boolean {
  return ALLOWLIST_RULES.some(
    (rule) => rule.method === method && rule.pattern.test(path),
  );
}

async function proxyHandler(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const method = req.method;
  const resolvedParams = await context.params;
  const pathSegments = resolvedParams?.path || [];
  const targetPath = "/" + pathSegments.join("/");

  // 1. Path traversal & null byte sanitization
  if (
    targetPath.includes("..") ||
    targetPath.includes("%2e%2e") ||
    targetPath.includes("%2E%2E") ||
    targetPath.includes("\0") ||
    targetPath.includes("\\")
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_INVALID_PATH",
          message:
            "Bad Request: Malformed or prohibited path traversal detected.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 400 },
    );
  }

  // 2. Strict Prohibition: Customer routes are unconditionally blocked on Worker BFF
  if (targetPath.startsWith("/api/v1/customer")) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_FORBIDDEN_INGRESS",
          message:
            "Forbidden: Customer endpoints cannot be accessed via the Worker Portal proxy.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 403 },
    );
  }

  // 3. Deny-by-default allowlist verification
  if (!isAllowlisted(method, targetPath)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_ROUTE_NOT_ALLOWLISTED",
          message: `Forbidden: Method ${method} on endpoint ${targetPath} is not allowlisted on the worker portal proxy.`,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 403 },
    );
  }

  // 3.5 Strict Loopback Origin/Referer verification for Worker Portal state-changing requests
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const originHeader =
      req.headers.get("origin") || req.headers.get("referer");
    if (originHeader) {
      const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((o) => o.trim().toLowerCase())
        .filter(Boolean);
      try {
        const originCheck = validateWorkerOrigin(originHeader, allowedOrigins);
        if (!originCheck.allowed) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "ERR_CSRF_INVALID_ORIGIN",
                message: `Forbidden: Worker Portal origin '${originCheck.normalizedOrigin}' is restricted to loopback hosts.`,
                timestamp: new Date().toISOString(),
              },
            },
            { status: 403 },
          );
        }
      } catch {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "ERR_CSRF_MALFORMED_ORIGIN",
              message: "Forbidden: Malformed Origin or Referer header.",
              timestamp: new Date().toISOString(),
            },
          },
          { status: 403 },
        );
      }
    }
  }

  // 4. Payload Size Check (< 6MB for multipart media uploads, < 1MB otherwise)
  const contentLength = Number(req.headers.get("content-length") || 0);
  const isMediaUpload =
    method === "POST" &&
    /^\/api\/v1\/worker\/catalogue\/products\/[a-zA-Z0-9_-]+\/media$/.test(
      targetPath,
    );
  const maxPayloadSize = isMediaUpload ? 6 * 1024 * 1024 : 1 * 1024 * 1024;
  if (contentLength > maxPayloadSize) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_PAYLOAD_TOO_LARGE",
          message: `Payload Too Large: Maximum permitted size is ${isMediaUpload ? "6MB" : "1MB"}.`,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 413 },
    );
  }

  // 5. Header & Cookie preparation
  const forwardHeaders = new Headers();
  forwardHeaders.set("Accept", req.headers.get("accept") || "application/json");
  forwardHeaders.set(
    "User-Agent",
    req.headers.get("user-agent") || "Riverridge-Worker-Proxy",
  );

  const contentType = req.headers.get("content-type");
  if (contentType) {
    forwardHeaders.set("Content-Type", contentType);
  }

  const internalApiSecret = process.env.INTERNAL_API_SECRET;
  if (internalApiSecret) {
    forwardHeaders.set("x-internal-api-secret", internalApiSecret);
  }

  const clientProvidedCsrf = req.headers.get("x-csrf-token");
  const csrfCookie = req.cookies.get("rr_csrf_token")?.value;
  const activeCsrf = clientProvidedCsrf || csrfCookie;
  if (activeCsrf) {
    forwardHeaders.set("X-CSRF-Token", activeCsrf);
  }

  // Cookie forwarding: Forward only worker cookie (rr_wrk_sid) and csrf token, strip customer cookies
  const cookies = req.cookies;
  const workerSession = cookies.get("rr_wrk_sid")?.value;
  const cookieList: string[] = [];
  if (workerSession) {
    cookieList.push(`rr_wrk_sid=${workerSession}`);
  }
  if (activeCsrf) {
    cookieList.push(`rr_csrf_token=${activeCsrf}`);
  }
  if (cookieList.length > 0) {
    forwardHeaders.set("Cookie", cookieList.join("; "));
  }

  const destinationUrl = `${getApiBaseUrl()}${targetPath}${req.nextUrl.search}`;

  try {
    let body: BodyInit | undefined = undefined;
    if (method !== "GET" && method !== "HEAD") {
      body = await req.arrayBuffer();
    }

    const apiResponse = await fetch(destinationUrl, {
      method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const responseBody = await apiResponse.arrayBuffer();
    const proxyResponse = new NextResponse(responseBody, {
      status: apiResponse.status,
      statusText: apiResponse.statusText,
    });

    // Pass through safe headers
    const contentTypeHeader = apiResponse.headers.get("content-type");
    if (contentTypeHeader) {
      proxyResponse.headers.set("Content-Type", contentTypeHeader);
    }

    // Set-Cookie rewrite: Forward clean single headers preserving HttpOnly/SameSite to Worker loopback origin
    const setCookies =
      typeof (apiResponse.headers as any).getSetCookie === "function"
        ? (apiResponse.headers as any).getSetCookie()
        : apiResponse.headers.get("set-cookie")
          ? [apiResponse.headers.get("set-cookie")]
          : [];

    const cookieSecure = isCookieSecureEnabled();
    for (const cookieStr of setCookies) {
      if (cookieStr) {
        proxyResponse.headers.append(
          "Set-Cookie",
          rewriteSetCookieForLocalHttp(cookieStr, cookieSecure),
        );
      }
    }

    return proxyResponse;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_BFF_GATEWAY_FAILURE",
          message: "Unable to communicate with internal API service.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 502 },
    );
  }
}

export const GET = proxyHandler;
export const POST = proxyHandler;
export const PATCH = proxyHandler;
export const PUT = proxyHandler;
export const DELETE = proxyHandler;

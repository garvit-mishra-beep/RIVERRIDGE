import express, { Express, Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { requestLogger, logger } from "./middleware/logger";
import { loopbackIngressGuard } from "./middleware/ingress";
import { errorHandler } from "./middleware/error-handler";
import { csrfProtection, getCsrfTokenHandler } from "./middleware/csrf";
import { healthRouter } from "./routes/health";
import { createCatalogueRouter } from "./modules/catalogue/catalogue.routes";
import { createCustomerAuthRouter } from "./modules/auth/customer.auth.routes";
import { createWorkerAuthRouter } from "./modules/auth/worker.auth.routes";
import { createWorkerAdminRouter } from "./modules/workers/worker.admin.routes";
import { createCartRouter } from "./modules/cart/cart.routes";
import { createCheckoutRouter } from "./modules/checkout/checkout.routes";
import { createPaymentRouter } from "./modules/payment/payment.routes";
import { createOrderRouter } from "./modules/order/order.routes";
import { createCustomerProfileRouter } from "./modules/customer/profile/customer.profile.routes";
import { createCustomerAddressRouter } from "./modules/customer/addresses/customer.address.routes";
import { createCustomerWishlistRouter } from "./modules/customer/wishlist/customer.wishlist.routes";
import { createCustomerReturnsRouter } from "./modules/customer/returns/customer.returns.routes";
import { createCustomerRefundsRouter } from "./modules/customer/refunds/customer.refunds.routes";
import { createDashboardRouter } from "./modules/dashboard/dashboard.routes";
import {
  createCatalogueAdminRouter,
  createPublicMediaRouter,
} from "./modules/catalogue-admin/catalogue-admin.routes";
import {
  createInventoryRouter,
  createWarehouseRouter,
} from "./modules/inventory/inventory.routes";
import { createFulfilmentRouter } from "./modules/fulfilment/fulfilment.routes";
import { createWholesaleRouter } from "./modules/wholesale/wholesale.routes";
import { createAfterSalesRouter } from "./modules/after-sales/after-sales.routes";
import { createSuppliersRouter } from "./modules/suppliers/suppliers.routes";
import { createRawMaterialsRouter } from "./modules/raw-materials/raw-materials.routes";
import { createProcurementRouter } from "./modules/procurement/procurement.routes";
import { createEngineeringRouter } from "./modules/engineering/engineering.routes";
import { createPlanningRouter } from "./modules/planning/planning.routes";
import { createMesRouter } from "./modules/mes/mes.routes";
import { createFinanceRouter } from "./modules/finance/finance.routes";
import { createAuditRouter } from "./modules/audit/audit.routes";
import {
  createErrorResponse,
  createSuccessResponse,
} from "@riverridge/utilities";
import {
  validateStorefrontOrigin,
  validateWorkerOrigin,
} from "@riverridge/configuration";

export function createApp(): Express {
  const app = express();

  // Enforce trust only for local loopback proxy (AUTH-007)
  app.set("trust proxy", "loopback");

  // 1. Security Headers
  app.use(helmet());

  // 2. CORS Allowlist (Loopback-only for worker/admin; loopback + RFC1918 LAN port 3000 for storefront/public)
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim().toLowerCase())
    .filter(Boolean);
  app.use((req, res, next) => {
    const corsMiddleware = cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. BFF proxy, server-to-server, curl)
        if (!origin) {
          callback(null, true);
          return;
        }
        try {
          const isWorkerOrAdmin =
            req.path.startsWith("/api/v1/worker") ||
            req.path.startsWith("/api/v1/admin");
          const result = isWorkerOrAdmin
            ? validateWorkerOrigin(origin, allowedOrigins)
            : validateStorefrontOrigin(origin, allowedOrigins);
          if (result.allowed) {
            callback(null, true);
            return;
          }
        } catch {
          // Malformed Origin falls through to 403 CORS rejection
        }
        const corsErr = new Error(
          `CORS Error: Origin ${origin} not permitted.`,
        );
        (corsErr as any).status = 403;
        (corsErr as any).code = "ERR_CORS_FORBIDDEN";
        callback(corsErr);
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-Id",
        "Idempotency-Key",
        "X-CSRF-Token",
      ],
    });
    corsMiddleware(req, res, next);
  });

  // 3. Cookie Parsing & Request Payload Restrictions
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // 4. Request Logging & Correlation ID
  app.use(requestLogger);

  // 5. Host Header Validation & DNS Rebinding Guard
  const explicitAllowedHosts = new Set(
    (process.env.ALLOWED_HOSTS || "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
  app.use((req: Request, res: Response, next) => {
    const rawHostHeader = (req.headers.host || "").trim().toLowerCase();
    const hostHeader = rawHostHeader.startsWith("[")
      ? rawHostHeader.slice(1, rawHostHeader.indexOf("]"))
      : rawHostHeader.split(":")[0];
    const isLoopbackHost =
      hostHeader === "localhost" ||
      hostHeader === "127.0.0.1" ||
      hostHeader === "::1" ||
      hostHeader === "";
    const isExplicitAllowedHost = explicitAllowedHosts.has(hostHeader);
    if (!isLoopbackHost && !isExplicitAllowedHost) {
      logger.warn({
        event: "SECURITY_DNS_REBINDING_BLOCKED",
        attemptedHost: req.headers.host,
        path: req.path,
        message: "Rejected request with unauthorized Host header.",
      });
      res
        .status(403)
        .json(
          createErrorResponse(
            "ERR_INVALID_HOST",
            "Forbidden: Host header does not match approved loopback origins.",
            { requestId: req.headers["x-request-id"] as string },
          ),
        );
      return;
    }
    next();
  });

  // 6. Ingress Loopback Protection for Worker & Admin Namespaces
  app.use(loopbackIngressGuard);

  // 7. CSRF Token Endpoint (Public)
  app.get("/api/v1/public/csrf-token", getCsrfTokenHandler);

  // 8. CSRF Protection Middleware
  app.use(csrfProtection);

  // 9. Route Namespaces
  app.use("/api/v1/public", healthRouter);

  // Public Catalogue & Discovery API (Phase 04)
  const catalogueRouter = createCatalogueRouter();
  app.use("/api/v1/public/catalog", catalogueRouter);
  app.use("/api/v1/public", catalogueRouter);
  app.use("/api/v1/public", createPublicMediaRouter());

  // Customer Authentication & Identity API (Phase 05)
  app.use("/api/v1/customer/auth", createCustomerAuthRouter());

  // Customer Shopping Bag & Commerce API (Phase 06)
  app.use("/api/v1/customer/cart", createCartRouter());
  app.use("/api/v1/customer/checkout", createCheckoutRouter());
  app.use("/api/v1/customer/payment", createPaymentRouter());
  app.use("/api/v1/customer/orders", createOrderRouter());

  // Customer Account, Address Book, Wishlist & After-Sales API (Phase 07)
  app.use("/api/v1/customer/profile", createCustomerProfileRouter());
  app.use("/api/v1/customer/addresses", createCustomerAddressRouter());
  app.use("/api/v1/customer/wishlist", createCustomerWishlistRouter());
  app.use("/api/v1/customer/returns", createCustomerReturnsRouter());
  app.use("/api/v1/customer/refunds", createCustomerRefundsRouter());

  // Worker Authentication API (Phase 05 - Loopback only)
  app.use("/api/v1/worker/auth", createWorkerAuthRouter());

  // Worker & RBAC Administration API (Phase 05 - Loopback only, OWNER / WORKERS_MANAGE)
  app.use("/api/v1/worker/admin", createWorkerAdminRouter());

  // Worker Enterprise Dashboard API (Phase 08 - Loopback only)
  app.use("/api/v1/worker/dashboard", createDashboardRouter());

  // Worker Product Catalogue Administration API (Phase 09 - Loopback only)
  app.use("/api/v1/worker/catalogue", createCatalogueAdminRouter());

  // Worker Finished Goods Inventory & Warehouse Management API (Phase 10 - Loopback only)
  app.use("/api/v1/worker/inventory", createInventoryRouter());
  app.use("/api/v1/worker/warehouses", createWarehouseRouter());

  // Worker Retail Fulfilment, Wholesale & After-Sales API (Phase 11 - Loopback only)
  app.use("/api/v1/worker/fulfilment", createFulfilmentRouter());
  app.use("/api/v1/worker/wholesale", createWholesaleRouter());
  app.use("/api/v1/worker/returns", createAfterSalesRouter());

  // Worker Procurement, Suppliers & Raw Materials API (Phase 12 - Loopback only)
  app.use("/api/v1/worker/suppliers", createSuppliersRouter());
  app.use("/api/v1/worker/raw-materials", createRawMaterialsRouter());
  app.use("/api/v1/worker/procurement", createProcurementRouter());

  // Worker Product Engineering, BOM, Routing & Costing API (Phase 13 - Loopback only)
  app.use("/api/v1/worker/engineering", createEngineeringRouter());

  // Worker Intelligent Production Planning & MRP API (Phase 14 - Loopback only)
  app.use("/api/v1/worker/planning", createPlanningRouter());

  // Worker Manufacturing Execution System (MES) API (Phase 15 - Loopback only)
  app.use("/api/v1/worker/mes", createMesRouter());

  // Worker Finance, Accounting & BI Analytics API (Phase 16 - Loopback only)
  app.use("/api/v1/worker/finance", createFinanceRouter());

  // Worker Security Audit & Compliance Logs API (Phase 17 - Loopback only)
  app.use("/api/v1/worker/audit", createAuditRouter());

  // Worker Test Endpoint (for loopback verification)
  app.get("/api/v1/worker/ping", (req: Request, res: Response) => {
    res.json(
      createSuccessResponse({
        message: "Worker loopback pong",
        authorized: true,
      }),
    );
  });

  // 10. 404 Fallback
  app.use((req: Request, res: Response) => {
    res.status(404).json(
      createErrorResponse(
        "ERR_NOT_FOUND",
        `Route ${req.method} ${req.path} not found.`,
        {
          requestId: req.headers["x-request-id"] as string,
        },
      ),
    );
  });

  // 11. Global Error Handler
  app.use(errorHandler);

  return app;
}

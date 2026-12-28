import { Request, Response, NextFunction } from "express";
import { CartService } from "./cart.service";
import {
  addToCartSchema,
  updateCartItemSchema,
  cartItemParamSchema,
  applyCouponSchema,
  mergeCartSchema,
} from "@riverridge/validation";
import {
  createSuccessResponse,
  createErrorResponse,
} from "@riverridge/utilities";
import { COOKIE_NAMES, isCookieSecureEnabled } from "@riverridge/configuration";
import { randomUUID } from "crypto";

function formatZodIssues(issues: any[]) {
  return issues.map((i) => ({
    field: i.path.join("."),
    message: i.message,
    code: i.code,
  }));
}

export class CartController {
  private cartService: CartService;

  constructor() {
    this.cartService = new CartService();
  }

  private resolvePrincipal(
    req: Request,
    res: Response,
  ): { customerId?: string; sessionId: string } {
    const customerId = req.customer?.id || (req as any).user?.sub;
    let sessionId = req.cookies[COOKIE_NAMES.GUEST_CART];

    if (!sessionId) {
      sessionId = `guest_${randomUUID()}`;
      res.cookie(COOKIE_NAMES.GUEST_CART, sessionId, {
        httpOnly: true,
        secure: isCookieSecureEnabled(),
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        path: "/",
      });
    }

    return { customerId, sessionId };
  }

  getCart = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const cart = await this.cartService.getCartSummary({
        customerId,
        sessionId,
      });
      res.json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  addItem = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const parsed = addToCartSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION_FAILED",
            "Invalid add to cart payload.",
            {
              details: formatZodIssues(parsed.error.issues),
            },
          ),
        );
        return;
      }

      const cart = await this.cartService.addItem({
        customerId,
        sessionId,
        variantId: parsed.data.variantId,
        quantity: parsed.data.quantity,
      });

      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  updateQuantity = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const paramParsed = cartItemParamSchema.safeParse(req.params);
      if (!paramParsed.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION_FAILED",
            "Invalid cart item ID.",
            {
              details: formatZodIssues(paramParsed.error.issues),
            },
          ),
        );
        return;
      }

      const bodyParsed = updateCartItemSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION_FAILED",
            "Invalid quantity payload.",
            {
              details: formatZodIssues(bodyParsed.error.issues),
            },
          ),
        );
        return;
      }

      const cart = await this.cartService.updateItemQuantity({
        customerId,
        sessionId,
        itemId: paramParsed.data.itemId,
        quantity: bodyParsed.data.quantity,
      });

      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  removeItem = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const paramParsed = cartItemParamSchema.safeParse(req.params);
      if (!paramParsed.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION_FAILED",
            "Invalid cart item ID.",
            {
              details: formatZodIssues(paramParsed.error.issues),
            },
          ),
        );
        return;
      }

      const cart = await this.cartService.removeItem({
        customerId,
        sessionId,
        itemId: paramParsed.data.itemId,
      });

      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  clearCart = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const cart = await this.cartService.clearCart({ customerId, sessionId });
      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  applyCoupon = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const parsed = applyCouponSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION_FAILED",
            "Invalid coupon code format.",
            {
              details: formatZodIssues(parsed.error.issues),
            },
          ),
        );
        return;
      }

      const cart = await this.cartService.applyCoupon({
        customerId,
        sessionId,
        code: parsed.data.code,
      });

      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  removeCoupon = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.resolvePrincipal(req, res);
      const cart = await this.cartService.removeCoupon({
        customerId,
        sessionId,
      });
      res.status(200).json(createSuccessResponse(cart));
    } catch (err) {
      next(err);
    }
  };

  mergeGuestCart = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const customerId = req.customer?.id || (req as any).user?.sub;
      if (!customerId) {
        res
          .status(401)
          .json(
            createErrorResponse(
              "ERR_UNAUTHORIZED",
              "Customer authentication required to merge cart.",
            ),
          );
        return;
      }

      const parsed = mergeCartSchema.safeParse(req.body);
      const guestSessionId =
        parsed.success && parsed.data.guestSessionId
          ? parsed.data.guestSessionId
          : req.cookies[COOKIE_NAMES.GUEST_CART];

      const result = await this.cartService.mergeGuestCart(
        customerId,
        guestSessionId,
      );

      // Invalidate guest cart cookie
      res.clearCookie(COOKIE_NAMES.GUEST_CART, { path: "/" });

      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };
}

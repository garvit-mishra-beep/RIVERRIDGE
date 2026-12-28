import { Request, Response, NextFunction } from "express";
import { CustomerWishlistService } from "./customer.wishlist.service";
import {
  addToWishlistSchema,
  mergeWishlistSchema,
  moveToBagSchema,
} from "@riverridge/validation";
import {
  createSuccessResponse,
  createErrorResponse,
} from "@riverridge/utilities";
import { isCookieSecureEnabled } from "@riverridge/configuration";
import crypto from "node:crypto";

export class CustomerWishlistController {
  private service: CustomerWishlistService;

  constructor() {
    this.service = new CustomerWishlistService();
  }

  private getSessionContext(
    req: Request,
    res: Response,
  ): { customerId?: string; sessionId: string } {
    const customerId = req.customer?.id;
    let sessionId =
      req.cookies?.rr_guest_wishlist_id ||
      (req.headers["x-guest-wishlist-id"] as string);

    if (!sessionId && !customerId) {
      sessionId = crypto.randomUUID();
      res.cookie("rr_guest_wishlist_id", sessionId, {
        httpOnly: true,
        secure: isCookieSecureEnabled(),
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        path: "/",
      });
    }

    return { customerId, sessionId };
  }

  getWishlist = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { customerId, sessionId } = this.getSessionContext(req, res);
      const summary = await this.service.getWishlistSummary(
        customerId,
        sessionId,
      );
      res.json(createSuccessResponse(summary));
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
      const { customerId, sessionId } = this.getSessionContext(req, res);
      const parseResult = addToWishlistSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse("ERR_VALIDATION", "Invalid wishlist item data.", {
            details: parseResult.error.issues,
          }),
        );
        return;
      }

      const { summary } = await this.service.addItem(
        parseResult.data,
        customerId,
        sessionId,
      );
      res.status(201).json(createSuccessResponse(summary));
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
      const { customerId, sessionId } = this.getSessionContext(req, res);
      const productIdOrItemId = req.params.id as string;

      const summary = await this.service.removeItem(
        productIdOrItemId,
        customerId,
        sessionId,
      );
      res.json(createSuccessResponse(summary));
    } catch (err) {
      next(err);
    }
  };

  mergeWishlist = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res
          .status(401)
          .json(
            createErrorResponse(
              "ERR_UNAUTHORIZED",
              "Authentication required to merge wishlist.",
            ),
          );
        return;
      }

      if (
        !req.cookies?.rr_guest_wishlist_id &&
        req.body?.guestSessionId === undefined
      ) {
        const summary = await this.service.getWishlistSummary(customerId);
        res.json(createSuccessResponse(summary));
        return;
      }

      const candidateGuestId =
        req.body?.guestSessionId ?? req.cookies?.rr_guest_wishlist_id;
      const parseResult = mergeWishlistSchema.safeParse({
        guestSessionId: candidateGuestId,
      });
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION",
            "Invalid guest session ID for merge.",
            {
              details: parseResult.error.issues,
            },
          ),
        );
        return;
      }

      const summary = await this.service.mergeWishlist(
        parseResult.data.guestSessionId,
        customerId,
      );
      res.clearCookie("rr_guest_wishlist_id", { path: "/" });
      res.json(createSuccessResponse(summary));
    } catch (err) {
      next(err);
    }
  };

  moveToBag = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      const guestCartId =
        req.cookies?.rr_guest_cart_id ||
        (req.headers["x-guest-cart-id"] as string);

      const parseResult = moveToBagSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse(
            "ERR_VALIDATION",
            "Invalid move to bag selection.",
            {
              details: parseResult.error.issues,
            },
          ),
        );
        return;
      }

      const result = await this.service.moveToBag(
        parseResult.data,
        customerId,
        guestCartId,
      );
      res.json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };
}

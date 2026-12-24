import { Router, type ErrorRequestHandler } from "express";
import { requireUser } from "./auth.ts";
import * as shop from "./commerce.ts";

export const routes = Router();
const num = (v: unknown) => (v ? Number(v) : undefined);

routes.get("/restaurants", requireUser, async (req, res) => {
  const q = req.query;
  res.json(await shop.searchRestaurants(res.locals.userId, {
    cuisine: q.cuisine as string | undefined, veg: q.veg === "true",
    maxPrice: num(q.maxPrice), minRating: num(q.minRating), maxEta: num(q.maxEta),
  }));
});
routes.get("/restaurants/:id/menu", requireUser, async (req, res) => {
  res.json(await shop.getMenu(res.locals.userId, String(req.params.id)));
});
routes.get("/cart", requireUser, async (_req, res) => {
  res.json(await shop.viewCart(res.locals.userId));
});
routes.post("/cart", requireUser, async (req, res) => {
  const quantity = req.body.quantity ?? 1;
  if (!Number.isInteger(quantity)) throw new shop.Oops("quantity must be a whole number");
  res.json(await shop.addToCart(res.locals.userId, String(req.body.dishId), quantity));
});
routes.post("/orders/preview", requireUser, async (req, res) => {
  res.json(await shop.previewOrder(res.locals.userId, req.body ?? {}));
});
routes.post("/orders", requireUser, async (req, res) => {
  res.json(await shop.placeOrder(res.locals.userId, String(req.body.confirmationId)));
});
routes.get("/orders/:id", requireUser, async (req, res) => {
  res.json(await shop.trackOrder(res.locals.userId, String(req.params.id)));
});
routes.post("/orders/:id/cancel", requireUser, async (req, res) => {
  res.json(await shop.cancelOrder(res.locals.userId, String(req.params.id)));
});

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof shop.Oops) return void res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
routes.use(onError);

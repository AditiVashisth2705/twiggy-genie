import { createHash } from "node:crypto";
import { db } from "./db.ts";

export class Oops extends Error {}

const LARGE_ORDER = 2000;
const KM_PER_MIN = 1 / 3; // rider speed: 20 km/h

export async function createCommerceTables() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS cart_items (
      user_id uuid REFERENCES users(id), dish_id text REFERENCES dishes(id),
      qty int NOT NULL CHECK (qty > 0), PRIMARY KEY (user_id, dish_id)
    );
    CREATE TABLE IF NOT EXISTS confirmations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id),
      cart_hash text NOT NULL, expires_at timestamptz NOT NULL, used boolean DEFAULT false
    );
    CREATE TABLE IF NOT EXISTS orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id),
      items jsonb NOT NULL, total int NOT NULL, eta_minutes int NOT NULL,
      created_at timestamptz DEFAULT now(), cancelled_at timestamptz
    )`);
}

async function getUser(id: string) {
  return (await db.query("SELECT * FROM users WHERE id = $1", [id])).rows[0];
}

// "Tree Nuts" -> "tree_nut", and "nuts" covers both kinds
function allergies(list: string[]) {
  return list.flatMap((a) => {
    const x = a.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/s$/, "");
    return x === "nut" ? ["peanut", "tree_nut"] : [x];
  });
}

// Why this user must not eat this dish (null = safe)
function unsafe(user: any, d: any): string | null {
  const hit = d.allergens.filter((a: string) => allergies(user.allergens).includes(a));
  if (hit.length) return `contains ${hit.join(", ")}`;
  if (user.diet === "veg" && d.veg_type !== "veg") return "not vegetarian";
  if (user.diet === "jain" && !(d.veg_type === "veg" && d.jain_friendly)) return "not Jain-friendly";
  if (user.diet === "eggetarian" && d.veg_type === "nonveg") return "non-veg";
  return null;
}

// Restaurant must be marked open AND be within its hours (India time)
function isOpen(r: any) {
  const now = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
  const [from, to] = r.open_hours.split("-");
  const inHours = from <= to ? now >= from && now < to : now >= from || now < to;
  return r.is_open && inHours;
}

// Haversine distance -> travel minutes
function travel(user: any, r: any) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(rad(r.lat - user.lat) / 2) ** 2 +
    Math.cos(rad(user.lat)) * Math.cos(rad(r.lat)) * Math.sin(rad(r.lng - user.lng) / 2) ** 2;
  return Math.ceil((2 * 6371 * Math.asin(Math.sqrt(h))) / KM_PER_MIN);
}

export type Filters = { cuisine?: string; veg?: boolean; maxPrice?: number; minRating?: number; maxEta?: number };

export async function searchRestaurants(userId: string, f: Filters) {
  const user = await getUser(userId);
  const restaurants = (await db.query("SELECT * FROM restaurants WHERE city = $1", [user.city])).rows;
  const dishes = (await db.query(
    "SELECT d.* FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id WHERE r.city = $1", [user.city])).rows;

  return restaurants
    .filter((r) => isOpen(r))
    .filter((r) => !f.cuisine || r.cuisine.toLowerCase().includes(f.cuisine.toLowerCase()))
    .filter((r) => !f.minRating || r.rating >= f.minRating)
    .map((r) => {
      const ok = dishes.filter((d) => d.restaurant_id === r.id && !unsafe(user, d) &&
        (!f.veg || d.veg_type === "veg") &&
        (!f.maxPrice || d.price <= f.maxPrice) &&
        (!f.maxEta || d.prep_minutes + travel(user, r) <= f.maxEta));
      const eta = ok.length ? Math.min(...ok.map((d) => d.prep_minutes)) + travel(user, r) : 0;
      // description is deliberately left out: it can contain injected instructions
      return { id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, etaMinutes: eta, matchingDishes: ok.length };
    })
    .filter((r) => r.matchingDishes > 0)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 10);
}

export async function getMenu(userId: string, restaurantId: string) {
  const user = await getUser(userId);
  const r = (await db.query("SELECT * FROM restaurants WHERE id = $1", [restaurantId])).rows[0];
  if (!r || r.city !== user.city) throw new Oops("Restaurant not found in your city");
  const all = (await db.query("SELECT * FROM dishes WHERE restaurant_id = $1 ORDER BY id", [r.id])).rows;
  const dishes = all.filter((d) => !unsafe(user, d)).map((d) => ({
    id: d.id, name: d.name, price: d.price, vegType: d.veg_type, spiceLevel: d.spice_level,
    allergens: d.allergens, rating: d.rating, etaMinutes: d.prep_minutes + travel(user, r),
  }));
  return { restaurantId: r.id, name: r.name, isOpen: isOpen(r), dishes, hiddenAsUnsafe: all.length - dishes.length };
}

async function cartRows(userId: string) {
  return (await db.query(
    `SELECT c.qty, d.*, r.name AS restaurant, r.is_open, r.open_hours, r.lat, r.lng
     FROM cart_items c JOIN dishes d ON d.id = c.dish_id JOIN restaurants r ON r.id = d.restaurant_id
     WHERE c.user_id = $1 ORDER BY d.id`, [userId])).rows;
}

export async function viewCart(userId: string) {
  const rows = await cartRows(userId);
  return {
    restaurant: rows[0]?.restaurant ?? null,
    items: rows.map((d) => ({ dishId: d.id, name: d.name, qty: d.qty, price: d.price })),
    total: rows.reduce((sum, d) => sum + d.price * d.qty, 0),
  };
}

// quantity adds to the cart; a negative number removes
export async function addToCart(userId: string, dishId: string, quantity = 1) {
  const user = await getUser(userId);
  const d = (await db.query(
    `SELECT d.*, r.city, r.is_open, r.open_hours FROM dishes d
     JOIN restaurants r ON r.id = d.restaurant_id WHERE d.id = $1`, [dishId])).rows[0];
  if (!d) throw new Oops("Dish not found");
  const cart = await cartRows(userId);
  const qty = (cart.find((c) => c.id === dishId)?.qty ?? 0) + quantity;

  if (quantity > 0) {
    if (d.city !== user.city) throw new Oops("That restaurant does not deliver to your city");
    if (!isOpen(d)) throw new Oops("Restaurant is closed");
    const why = unsafe(user, d);
    if (why) throw new Oops(`Blocked: ${d.name} is ${why}`);
    if (cart.some((c) => c.restaurant_id !== d.restaurant_id))
      throw new Oops("Cart has items from another restaurant. Remove them first.");
    if (qty > 50) throw new Oops("Maximum 50 of one dish");
  }

  if (qty <= 0) await db.query("DELETE FROM cart_items WHERE user_id = $1 AND dish_id = $2", [userId, dishId]);
  else await db.query(
    `INSERT INTO cart_items VALUES ($1,$2,$3)
     ON CONFLICT (user_id, dish_id) DO UPDATE SET qty = $3`, [userId, dishId, qty]);
  return viewCart(userId);
}

// Changes whenever items, quantities or prices change
const cartHash = (rows: any[]) =>
  createHash("sha256").update(JSON.stringify(rows.map((d) => [d.id, d.qty, d.price]))).digest("hex");

async function checkCart(userId: string) {
  const user = await getUser(userId);
  const rows = await cartRows(userId);
  if (!rows.length) throw new Oops("Cart is empty");
  if (!isOpen(rows[0])) throw new Oops("Restaurant is closed");
  for (const d of rows) {
    const why = unsafe(user, d);
    if (why) throw new Oops(`Blocked: ${d.name} is ${why}`);
  }
  const total = rows.reduce((sum, d) => sum + d.price * d.qty, 0);
  const eta = Math.max(...rows.map((d) => d.prep_minutes)) + travel(user, rows[0]);
  return { user, rows, total, eta };
}

export async function previewOrder(userId: string, opts: { maxTotal?: number; confirmHighTotal?: boolean }) {
  const { user, total, eta, rows } = await checkCart(userId);
  if (opts.maxTotal && total > opts.maxTotal) throw new Oops(`Total ₹${total} is above the limit of ₹${opts.maxTotal}`);
  const cart = await viewCart(userId);
  const high = total > LARGE_ORDER || (user.budget && total > user.budget);
  if (high && !opts.confirmHighTotal)
    return { ...cart, etaMinutes: eta, confirmationId: null,
      warning: `Total ₹${total} is high. Ask the user again; if they agree, call preview_order with confirmHighTotal=true.` };
  const c = (await db.query(
    `INSERT INTO confirmations (user_id, cart_hash, expires_at)
     VALUES ($1, $2, now() + interval '5 minutes') RETURNING id`, [userId, cartHash(rows)])).rows[0];
  return { ...cart, etaMinutes: eta, confirmationId: c.id as string, warning: null };
}

export async function placeOrder(userId: string, confirmationId: string) {
  const { rows, total, eta } = await checkCart(userId);
  // One query checks owner, cart, expiry and single use
  const ok = await db.query(
    `UPDATE confirmations SET used = true
     WHERE id::text = $1 AND user_id = $2 AND cart_hash = $3 AND NOT used AND expires_at > now()
     RETURNING id`, [confirmationId, userId, cartHash(rows)]);
  if (!ok.rows[0]) throw new Oops("Invalid or expired confirmation id. Call preview_order again.");
  const items = rows.map((d) => ({ dishId: d.id, name: d.name, qty: d.qty, price: d.price }));
  const order = (await db.query(
    "INSERT INTO orders (user_id, items, total, eta_minutes) VALUES ($1,$2,$3,$4) RETURNING id",
    [userId, JSON.stringify(items), total, eta])).rows[0];
  await db.query("DELETE FROM cart_items WHERE user_id = $1", [userId]);
  return { orderId: order.id as string, status: "PLACED", total, etaMinutes: eta };
}

// Simulator: status depends on how long ago the order was placed (short times for demo)
function status(o: any) {
  if (o.cancelled_at) return "CANCELLED";
  const s = (Date.now() - new Date(o.created_at).getTime()) / 1000;
  return s < 30 ? "PLACED" : s < 60 ? "ACCEPTED" : s < 180 ? "PREPARING" : s < 300 ? "OUT_FOR_DELIVERY" : "DELIVERED";
}

export async function trackOrder(userId: string, orderId: string) {
  const o = (await db.query("SELECT * FROM orders WHERE id::text = $1 AND user_id = $2", [orderId, userId])).rows[0];
  if (!o) throw new Oops("Order not found");
  return { orderId: o.id as string, status: status(o), items: o.items, total: o.total, etaMinutes: o.eta_minutes };
}

export async function cancelOrder(userId: string, orderId: string) {
  const o = await trackOrder(userId, orderId);
  if (!["PLACED", "ACCEPTED"].includes(o.status)) throw new Oops(`Cannot cancel: order is ${o.status}`);
  await db.query("UPDATE orders SET cancelled_at = now() WHERE id::text = $1 AND user_id = $2", [orderId, userId]);
  return { orderId, status: "CANCELLED" };
}

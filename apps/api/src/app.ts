import { Hono } from "hono";

/**
 * The Grind HTTP API. Routes are chained on one Hono instance so `AppType` carries every route's types, which the
 * mobile app uses through Hono's typed client (`hc<AppType>`).
 */
export const app = new Hono().get("/health", (c) => c.json({ ok: true }));

export type AppType = typeof app;

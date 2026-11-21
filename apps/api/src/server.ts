import { serve } from "@hono/node-server";
import { app } from "./app";

// Local development server. The production entry point depends on where the API is deployed and comes later.
const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Grind API on http://localhost:${info.port}`);
});

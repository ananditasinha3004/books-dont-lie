import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { classroom, closeClassroomStore } from "./classroom.js";

// The Vite single-file build embeds all scripts and styles in index.html.
// Serve only that public file, never project files or the SQLite database.
const html = await readFile(new URL("./dist/index.html", import.meta.url));
const port = Number(process.env.PORT || 4173);
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  try {
    await classroom(req, res, () => {
      const path = new URL(req.url, "http://localhost").pathname;
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD" });
        return res.end();
      }
      if (path === "/healthz") {
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end(req.method === "HEAD" ? undefined : "ok");
      }
      if (path !== "/" && path !== "/index.html") {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": html.length,
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : html);
    });
  } catch (error) {
    console.error("Request failed:", error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
// Keep upstream connections available long enough for Render's proxy to reuse
// them. Node's short default can cause intermittent 502s without app errors.
// https://render.com/tutorials/when-deploys-go-wrong/runtime-errors
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;
server.requestTimeout = 120000;
server.listen(port, process.env.HOST || "0.0.0.0", () => {
  console.log(`App listening on port ${server.address().port}`);
});
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(async () => {
      await closeClassroomStore();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  });
}

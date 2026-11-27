const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const root = __dirname;
const dataDirectory = path.resolve(root, process.env.DATA_DIR || "data");
const messageFile = path.join(dataDirectory, "messages.ndjson");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);
const maxBodyBytes = 12 * 1024;
const maxMessagesPerWindow = 5;
const rateWindowMs = 15 * 60 * 1000;
const requests = new Map();
let lastRateCleanup = Date.now();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(payload));
}

function commonHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self' mailto:");
}

function rateLimited(request, now) {
  if (now - lastRateCleanup >= rateWindowMs) {
    for (const [address, times] of requests) {
      const activeTimes = times.filter((time) => now - time < rateWindowMs);
      if (activeTimes.length) requests.set(address, activeTimes);
      else requests.delete(address);
    }
    lastRateCleanup = now;
  }
  const key = request.socket.remoteAddress || "unknown";
  const recent = (requests.get(key) || []).filter((time) => now - time < rateWindowMs);
  if (recent.length >= maxMessagesPerWindow) {
    requests.set(key, recent);
    return true;
  }
  recent.push(now);
  requests.set(key, recent);
  return false;
}

async function readJson(request) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBodyBytes) throw Object.assign(new Error("Message is too large."), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Please check the form and try again."), { status: 400 });
  }
}

function cleanField(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

async function handleContact(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return sendJson(response, 405, { ok: false, message: "Use the contact form to send a message." });
  }
  if (!String(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    return sendJson(response, 415, { ok: false, message: "Unsupported request format." });
  }
  if (rateLimited(request, Date.now())) {
    return sendJson(response, 429, { ok: false, message: "Please wait a little before sending another message." });
  }

  try {
    const payload = await readJson(request);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return sendJson(response, 400, { ok: false, message: "Please submit the contact form fields." });
    }
    if (cleanField(payload.website, 200)) return sendJson(response, 202, { ok: true });

    const name = cleanField(payload.name, 100);
    const email = cleanField(payload.email, 160);
    const message = cleanField(payload.message, 5000);
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (name.length < 2 || !emailPattern.test(email) || message.length < 10) {
      return sendJson(response, 400, { ok: false, message: "Please enter a name, a valid email, and a message of at least 10 characters." });
    }

    const record = {
      receivedAt: new Date().toISOString(),
      name,
      email,
      message,
    };
    await fs.promises.mkdir(dataDirectory, { recursive: true });
    await fs.promises.appendFile(messageFile, `${JSON.stringify(record)}\n`, { encoding: "utf8", mode: 0o600 });
    return sendJson(response, 201, { ok: true, message: "Thanks — your note has been received." });
  } catch (error) {
    return sendJson(response, error.status || 500, {
      ok: false,
      message: error.status ? error.message : "Something went wrong. Please email Lakshita directly.",
    });
  }
}

async function serveFile(request, response, pathname) {
  const decoded = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  const filePath = path.resolve(root, `.${decoded}`);
  const relative = path.relative(root, filePath);
  const allowed = relative === "index.html" || relative === "styles.css" || relative === "contact.css" || relative === "script.js" || relative.startsWith(`assets${path.sep}`);
  if (!allowed || relative.startsWith("..") || path.isAbsolute(relative)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return response.end("Not found");
  }
  try {
    const file = await fs.promises.readFile(filePath);
    const etag = `"${createHash("sha256").update(file).digest("hex")}"`;
    const cacheHeaders = {
      "Cache-Control": "public, max-age=0, must-revalidate",
      ETag: etag,
    };
    if (request.headers["if-none-match"] === etag) {
      response.writeHead(304, cacheHeaders);
      return response.end();
    }
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      ...cacheHeaders,
    });
    response.end(request.method === "HEAD" ? undefined : file);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  commonHeaders(response);
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/healthz" && request.method === "GET") {
    return sendJson(response, 200, { ok: true });
  }
  if (url.pathname === "/api/contact") return handleContact(request, response);
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    return response.end("Method not allowed");
  }
  try {
    await serveFile(request, response, url.pathname);
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Invalid request");
  }
});

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT must be an integer between 1 and 65535.");
  process.exit(1);
}

server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;

server.listen(port, host, () => {
  console.log(`Lakshita's portfolio is running at http://${host}:${port}`);
  console.log(`Contact messages are stored in DATA_DIR (${dataDirectory}).`);
  console.log("Stop the server with Ctrl+C.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close((error) => {
      if (error) {
        console.error("Server shutdown failed.", error);
        process.exitCode = 1;
      }
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}

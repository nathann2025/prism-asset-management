import "dotenv/config";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const maximumBodyBytes = 12_000;
const contactRecipient = "info@projectinvestcapital.com";
const rateLimitWindowMs = 15 * 60 * 1000;
const rateLimitMaximum = 5;
const rateLimits = new Map();
const pages = new Set([
  "index.html",
  "our-approach.html",
  "investment-services.html",
  "company.html",
  "contact.html",
  "legal-notice.html",
]);

function emailDeliveryReady() {
  const port = Number(process.env.SMTP_PORT);
  return Boolean(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactRecipient) &&
    process.env.SMTP_HOST &&
    Number.isInteger(port) && port > 0 && port < 65536 &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD,
  );
}

function setSecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
  );
}

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBodyBytes) throw new Error("body-too-large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function normalize(value, limit) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, limit) : "";
}

function isRateLimited(key) {
  const now = Date.now();
  for (const [address, entry] of rateLimits) {
    if (now - entry.start >= rateLimitWindowMs) rateLimits.delete(address);
  }
  const saved = rateLimits.get(key);
  if (!saved || now - saved.start >= rateLimitWindowMs) {
    rateLimits.set(key, { start: now, count: 1 });
    return false;
  }
  saved.count += 1;
  return saved.count > rateLimitMaximum;
}

function sameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

async function handleContact(request, response) {
  if (request.method === "GET" && request.url === "/api/contact/status") {
    return sendJson(response, 200, { ready: emailDeliveryReady() });
  }
  if (request.method !== "POST" || request.url !== "/api/contact") {
    return sendJson(response, 404, { message: "Not found." });
  }
  if (!sameOrigin(request)) return sendJson(response, 403, { message: "This request could not be accepted." });
  if (!request.headers["content-type"]?.includes("application/json")) {
    return sendJson(response, 415, { message: "Please submit the form using the website." });
  }
  if (!emailDeliveryReady()) {
    return sendJson(response, 503, { message: "Email delivery is not configured yet. Please email info@projectinvestcapital.com directly." });
  }

  const source = request.socket.remoteAddress || "unknown";
  if (isRateLimited(source)) return sendJson(response, 429, { message: "Please wait before sending another enquiry." });

  let input;
  try {
    input = await readJsonBody(request);
  } catch (error) {
    const tooLarge = error.message === "body-too-large";
    return sendJson(response, tooLarge ? 413 : 400, { message: tooLarge ? "Your message is too long." : "Please check the form and try again." });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return sendJson(response, 400, { message: "Please check the form and try again." });
  }

  if (normalize(input.companyWebsite, 200)) return sendJson(response, 200, { ok: true });

  const firstName = normalize(input.firstName, 60);
  const lastName = normalize(input.lastName, 60);
  const email = normalize(input.email, 254);
  const phone = normalize(input.phone, 32);
  const message = normalize(input.message, 4000);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPhone = !phone || /^[+()\d .-]{6,32}$/.test(phone);
  if (!firstName || !lastName || !validEmail || !validPhone || message.length < 10) {
    return sendJson(response, 400, { message: "Enter your first and last name, a valid email address and a message of at least 10 characters. Check the phone number format if you provided one." });
  }

  try {
    const secure = String(process.env.SMTP_SECURE).toLowerCase() === "true";
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      connectionTimeout: 12_000,
      greetingTimeout: 12_000,
      socketTimeout: 20_000,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: contactRecipient,
      replyTo: email,
      subject: "Website enquiry — PROJECT INVEST",
      text: `First name: ${firstName}\nLast name: ${lastName}\nPhone: ${phone || "Not provided"}\nEmail: ${email}\n\nMessage:\n${message}`,
    });
    return sendJson(response, 200, { ok: true });
  } catch {
    return sendJson(response, 502, { message: "We could not deliver your message right now. Please email info@projectinvestcapital.com directly." });
  }
}

function contentType(file) {
  const extension = path.extname(file).toLowerCase();
  return ({
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
  })[extension];
}

async function serveStatic(request, response, pathname) {
  const requested = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  const name = requested.slice(1);
  const isPage = pages.has(name);
  const isAsset = name.startsWith("assets/") && !name.split("/").some((part) => part.startsWith("."));
  if (!isPage && !isAsset) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    response.end("Not found.");
    return;
  }
  const file = path.resolve(root, name);
  if (!file.startsWith(`${root}${path.sep}`) || !contentType(file)) {
    response.writeHead(404);
    response.end();
    return;
  }
  try {
    const data = await readFile(file);
    response.writeHead(200, {
      "Content-Type": contentType(file),
      "Cache-Control": file.endsWith(".html") ? "no-cache" : "public, max-age=3600",
    });
    response.end(data);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found.");
  }
}

const server = createServer((request, response) => {
  setSecurityHeaders(response);
  let url;
  try {
    url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  } catch {
    response.writeHead(400);
    response.end();
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    handleContact(request, response, url.pathname).catch(() => {
      if (!response.headersSent) sendJson(response, 500, { message: "The request could not be completed." });
    });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }
  serveStatic(request, response, url.pathname).catch(() => {
    if (!response.headersSent) {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("The page could not be loaded.");
    }
  });
});

server.listen(port, host, () => {
  console.log(`PROJECT INVEST site available at http://${host}:${port}`);
});

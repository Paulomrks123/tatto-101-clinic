import { createFileRoute } from "@tanstack/react-router";

const COOKIE_NAME = "101clinic_admin_session";
const SESSION_SECONDS = 60 * 60 * 12;

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD;
}

async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function hasValidSession(request: Request, secret: string) {
  const cookie = request.headers.get("cookie") ?? "";
  const token = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!token) return false;
  const [expiresAt, signature, extra] = token.split(".");
  if (!expiresAt || !signature || extra || !/^\d+$/.test(expiresAt)) return false;
  const expiry = Number(expiresAt);
  if (!Number.isSafeInteger(expiry) || expiry <= Math.floor(Date.now() / 1000)) return false;
  return (await sign(expiresAt, secret)) === signature;
}

function cookie(value: string, maxAge: number) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

function json(body: object, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...Object.fromEntries(new Headers(headers).entries()) },
  });
}

export const Route = createFileRoute("/api/admin")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = getAdminPassword();
        if (!secret) return json({ authenticated: false, error: "Administração ainda não configurada." }, 503);
        return json({ authenticated: await hasValidSession(request, secret) }, 200, { "cache-control": "no-store" });
      },
      POST: async ({ request }) => {
        const secret = getAdminPassword();
        if (!secret) return json({ error: "Administração ainda não configurada." }, 503);
        const origin = request.headers.get("origin");
        if (!origin || new URL(origin).host !== new URL(request.url).host) {
          return json({ error: "Requisição não autorizada." }, 403);
        }
        let body: { action?: string; password?: string };
        try {
          body = await request.json();
        } catch {
          return json({ error: "Requisição inválida." }, 400);
        }
        if (body.action === "logout") {
          return json({ success: true }, 200, { "set-cookie": cookie("", 0) });
        }
        if (body.action !== "login" || typeof body.password !== "string" || body.password.length > 256) {
          return json({ error: "Dados inválidos." }, 400);
        }
        const supplied = await sign(body.password, secret);
        const expected = await sign(secret, secret);
        if (supplied !== expected) return json({ error: "Senha incorreta. Tente novamente." }, 401);
        const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
        const signature = await sign(expiresAt, secret);
        return json({ success: true }, 200, {
          "set-cookie": cookie(`${expiresAt}.${signature}`, SESSION_SECONDS),
          "cache-control": "no-store",
        });
      },
    },
  },
});

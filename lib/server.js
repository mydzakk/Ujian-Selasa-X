import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { SignJWT } from "jose";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const jwtSecret = process.env.JWT_SECRET;

if (!url || !serviceKey || !jwtSecret) {
  throw new Error("Environment variables Supabase/JWT belum lengkap.");
}
if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET harus minimal 32 karakter.");
}

export const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

export function hashCode(code) {
  return createHash("sha256").update(code).digest("hex");
}

export async function createStudentToken(row) {
  const secret = new TextEncoder().encode(jwtSecret);
  return new SignJWT({
    accessCodeId: row.id,
    label: row.label,
    role: "student"
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(row.id)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);
}

export async function requireAdmin(req) {
  const header = req.headers.authorization || "";
  const accessToken = header.startsWith("Bearer ")
    ? header.slice(7)
    : null;

  if (!accessToken) {
    return { error: "Silakan login sebagai admin.", status: 401 };
  }

  const { data: userData, error: userError } =
    await supabase.auth.getUser(accessToken);

  if (userError || !userData?.user) {
    return { error: "Sesi admin tidak valid.", status: 401 };
  }

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (adminError || !admin) {
    return { error: "Akun ini tidak memiliki hak admin.", status: 403 };
  }

  return { user: userData.user };
}

export function sendJson(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  return res.end(JSON.stringify(body));
}

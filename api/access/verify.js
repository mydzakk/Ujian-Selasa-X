import { supabase, hashCode, createStudentToken, sendJson } from "../../lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method tidak diizinkan." });
  }

  try {
    const raw = String(req.body?.code || "").trim();

    if (!/^\d{4}$/.test(raw)) {
      return sendJson(res, 400, { error: "Masukkan 4 digit kode akses." });
    }

    const { data: row, error } = await supabase
      .from("access_codes")
      .select("id, label, status, expires_at")
      .eq("code_hash", hashCode(raw))
      .maybeSingle();

    if (error) throw error;

    if (!row || row.status !== "active") {
      return sendJson(res, 401, { error: "Kode salah atau sudah dinonaktifkan." });
    }

    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return sendJson(res, 403, { error: "Masa aktif kode akses sudah habis." });
    }

    const token = await createStudentToken(row);

    return sendJson(res, 200, {
      success: true,
      message: "Kode berhasil diverifikasi.",
      studentLabel: row.label,
      token
    });
  } catch (err) {
    console.error("access/verify:", err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}

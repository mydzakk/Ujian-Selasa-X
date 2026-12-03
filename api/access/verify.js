import { supabase, hashCode, createStudentToken, sendJson } from "../../lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method tidak diizinkan." });
  }

  try {
    const raw = String(req.body?.code || "").trim();
    const deviceId = String(req.body?.deviceId || "").trim();

    if (!/^\d{4}$/.test(raw)) {
      return sendJson(res, 400, { error: "Masukkan 4 digit kode akses." });
    }

    if (deviceId.length < 8 || deviceId.length > 128) {
      return sendJson(res, 400, { error: "Identitas perangkat tidak valid. Muat ulang halaman." });
    }

    const { data: row, error } = await supabase
      .from("access_codes")
      .select("id, label, status, device_id")
      .eq("code_hash", hashCode(raw))
      .maybeSingle();

    if (error) throw error;
    if (!row || row.status !== "active") {
      return sendJson(res, 401, { error: "Kode salah atau sudah dinonaktifkan." });
    }

    if (!row.device_id) {
      const { data: claimed, error: claimError } = await supabase
        .from("access_codes")
        .update({
          device_id: deviceId,
          bound_at: new Date().toISOString()
        })
        .eq("id", row.id)
        .is("device_id", null)
        .select("id")
        .maybeSingle();

      if (claimError) throw claimError;
      if (!claimed) {
        return sendJson(res, 403, { error: "Kode ini sudah digunakan di perangkat lain." });
      }
    } else if (row.device_id !== deviceId) {
      return sendJson(res, 403, { error: "Kode ini sudah terkunci di perangkat lain." });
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

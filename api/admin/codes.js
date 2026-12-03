import { randomInt } from "node:crypto";
import { supabase, hashCode, requireAdmin, sendJson } from "../../lib/server.js";

function makeAccessCode() {
  return String(randomInt(0, 10000)).padStart(4, "0");
}

export default async function handler(req, res) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return sendJson(res, auth.status, { error: auth.error });

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("access_codes")
        .select("id, label, status, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return sendJson(res, 200, { codes: data });
    }

    if (req.method === "POST") {
      const label = String(req.body?.label || "").trim();
      if (!label || label.length > 100) {
        return sendJson(res, 400, { error: "Nama siswa/label wajib diisi (maks. 100 karakter)." });
      }

      let code = null;
      let record = null;

      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = makeAccessCode();
        const { data, error } = await supabase
          .from("access_codes")
          .insert({
            label,
            code_hash: hashCode(candidate),
            status: "active",
            created_by: auth.user.id
          })
          .select("id, label, status, created_at")
          .single();

        if (!error) {
          code = candidate;
          record = data;
          break;
        }

        if (error.code !== "23505") {
          throw error;
        }
      }

      if (!code || !record) {
        return sendJson(res, 409, {
          error: "Gagal membuat kode 4 angka unik. Silakan coba lagi atau hapus kode lama."
        });
      }

      return sendJson(res, 201, {
        message: "Kode akses berhasil dibuat. Simpan kode ini sekarang.",
        code,
        record
      });
    }

    if (req.method === "PATCH") {
      const id = String(req.body?.id || "");
      const status = String(req.body?.status || "");
      if (!id || !["active", "revoked"].includes(status)) {
        return sendJson(res, 400, { error: "ID atau status tidak valid." });
      }

      const { data, error } = await supabase
        .from("access_codes")
        .update({ status })
        .eq("id", id)
        .select("id, label, status, created_at")
        .single();

      if (error) throw error;
      return sendJson(res, 200, { message: "Status kode diperbarui.", record: data });
    }

    res.setHeader("Allow", "GET, POST, PATCH");
    return sendJson(res, 405, { error: "Method tidak diizinkan." });
  } catch (err) {
    console.error("admin/codes:", err);
    return sendJson(res, 500, { error: "Terjadi kesalahan server." });
  }
}

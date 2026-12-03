# StudyPul — Backend kode akses individual

Backend ini menggunakan **Vercel Functions + Supabase**.

## Fitur yang sudah disiapkan
- Admin membuat kode unik untuk setiap siswa.
- Kode dapat digunakan berulang kali.
- Kode tidak memiliki tanggal kedaluwarsa.
- Admin dapat melihat daftar kode dan mengaktifkan/menonaktifkan kode.
- Kode disimpan sebagai SHA-256 hash, bukan teks asli.
- Kode yang dinonaktifkan langsung ditolak saat verifikasi.

## 1. Buat proyek Supabase
1. Buat proyek di https://supabase.com.
2. Buka SQL Editor.
3. Jalankan isi `schema.sql`.
4. Buka Authentication > Users, lalu buat akun admin.
5. Salin UUID akun admin tersebut.
6. Jalankan SQL berikut dengan UUID admin yang sebenarnya:

```sql
insert into public.admin_users (user_id)
values ('UUID-AKUN-ADMIN');
```

Jangan membagikan akun admin kepada siswa.

## 2. Siapkan environment variables
Tambahkan di Vercel Project > Settings > Environment Variables:
- `SUPABASE_URL` — Project URL Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` — service_role key dari Supabase.
- `JWT_SECRET` — string acak rahasia minimal 32 karakter.

**PENTING:** `SUPABASE_SERVICE_ROLE_KEY` dan `JWT_SECRET` hanya boleh berada di server/Vercel Environment Variables. Jangan pernah menaruhnya di `index.html`, JavaScript browser, GitHub publik, atau screenshot.

## 3. Pasang backend ke proyek Vercel
Ekstrak seluruh isi paket (`index.html`, `admin.html`, folder `api`, folder `lib`, `package.json`, dan `vercel.json`) ke root repository website StudyPul.

Deploy ulang dari Vercel.

## 4. Dashboard admin

Setelah deploy, buka `https://DOMAIN-STUDYPUL/admin.html`. Masukkan Supabase Project URL, **anon/publishable key** (bukan service role key), email, dan password admin. Dashboard dapat membuat kode, melihat daftar kode, mencari nama/label, serta mengaktifkan atau menonaktifkan kode. Login admin memakai Supabase Auth dan API server tetap memeriksa tabel `admin_users`.

Pastikan URL dan anon key berasal dari Supabase Project Settings > API. Akun admin harus sudah dibuat di Authentication dan UUID-nya terdaftar pada tabel `admin_users`.

## 5. API yang tersedia

### Verifikasi kode siswa
`POST /api/access/verify`

Body JSON:
```json
{ "code": "4829" }
```

Jika benar, server mengembalikan `success`, `studentLabel`, dan `token`.

### Daftar kode (admin)
`GET /api/admin/codes`

Header:
`Authorization: Bearer SUPABASE_ADMIN_ACCESS_TOKEN`

### Buat kode (admin)
`POST /api/admin/codes`

Header yang sama. Body:
```json
{ "label": "Nama Siswa" }
```

Kode asli hanya dikirim satu kali saat dibuat. Salin dan bagikan secara pribadi kepada siswa.

### Nonaktifkan / aktifkan kode (admin)
`PATCH /api/admin/codes`

Body:
```json
{ "id": "UUID-KODE", "status": "revoked" }
```
Untuk mengaktifkan kembali, gunakan `"status": "active"`.

## 6. Contoh sambungan form login HTML

Pastikan elemen HTML memiliki ID `accessForm`, `accessCode`, dan `loginMessage`:

```html
<form id="accessForm">
  <input id="accessCode" type="text" placeholder="Masukkan kode akses" required>
  <button type="submit">Masuk</button>
  <p id="loginMessage"></p>
</form>

<script>
document.getElementById("accessForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const code = document.getElementById("accessCode").value.trim();
  const message = document.getElementById("loginMessage");
  message.textContent = "Memeriksa kode...";

  try {
    const response = await fetch("/api/access/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Kode tidak valid.");

    // Simpan token sesi, bukan kode akses.
    localStorage.setItem("studypul_session", result.token);
    message.textContent = "Berhasil! Selamat datang, " + result.studentLabel;

    // Ganti bagian ini sesuai ID halaman utama website StudyPul.
    document.getElementById("loginPage").hidden = true;
    document.getElementById("mainPage").hidden = false;
  } catch (error) {
    message.textContent = error.message;
  }
});
</script>
```

Sesuaikan `loginPage` dan `mainPage` dengan ID elemen yang benar di index.html.

## Catatan keamanan penting
Login yang hanya menyembunyikan halaman dengan JavaScript **bukan proteksi penuh**: isi HTML/soal yang sudah dikirim ke browser masih dapat diperiksa. Untuk membatasi akses sungguhan, data soal, pembahasan, dan endpoint penting harus tetap diperiksa di server menggunakan token sesi. Token sesi contoh berlaku 30 hari; **kode aksesnya sendiri tetap berlaku selamanya** sampai admin menonaktifkannya.

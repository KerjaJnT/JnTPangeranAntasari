# Sistem Kerja J&T (Pangeran Antasari)

Aplikasi web mobile/desktop statis yang siap langsung dijalankan di **GitHub Pages** tanpa server backend.

## Struktur 3 Menu Utama

1. **KERJA** *(Tanpa Password)*
   - **Monitor Delivery**: Upload file report J&T (`.xlsx` / `.xls` / `.csv`) atau tempel teks/TSV, filter & urutkan data sprinter, salin/kirim laporan ke WhatsApp, unduh gambar tabel (`.png`), dan download Excel (`.csv`).
   - **Template Kerja**: 6 template pesan konfirmasi otomatis cabang **`PANGERAN_ANTASARI`** (*PTMP Standard*, *PTMP Returan*, *POD Cancel Order*, *No WA Tidak Terdaftar*, *Konfirmasi Penerima*, dan *Konfirmasi TTD Retur*) lengkap dengan auto-save dan kirim langsung ke WhatsApp.
   - **Tukar Shift**: Pengajuan tukar shift dengan rekan (19 sprinter terdaftar beserta hari libur tetap) atau pengajuan libur di lain hari tanpa tukar, lengkap dengan preview pesan WhatsApp, jadwal libur tim, dan riwayat pengajuan (.csv).
2. **MDP** *(Password: `171717`)*
   - Khusus tim gudang/MDP: mencentang/batal centang checklist harian (**SUBUH**, **PAGI**, **SIANG**, **MALAM**), melihat **Tabel 1–31**, menyalin laporan WhatsApp, serta ekspor CSV/Backup JSON.
3. **PIC** *(Password: `imam199817`)*
   - Akses penuh untuk mengelola identitas operasional, tambah/ubah/hapus daftar tugas MDP, menambahkan catatan & PIC per tugas, reset daftar tugas, serta restore backup JSON.

## Cara Upload & Jalankan di GitHub Pages

1. Buka [GitHub](https://github.com) dan login ke akun Anda.
2. Buat repository baru (**New repository**, pilih **Public**), atau buka repository yang sudah ada.
3. Unggah seluruh file di folder ini (`index.html`, `styles.css`, `app.js`, `manifest.json`, `icon.svg`, `.nojekyll`, `README.md`) lalu klik **Commit changes**.
4. Masuk ke **Settings -> Pages**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu 1–2 menit lalu buka URL GitHub Pages Anda (`https://<username>.github.io/<nama-repo>/`).

> **Catatan:** Seluruh file bersifat statis dan siap langsung diunggah/diperbarui di GitHub Pages tanpa menjalankan server lokal.

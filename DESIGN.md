# Design System - Batam Seken E-Commerce

- **Konsep:** Modern Clean Marketplace (inspirasi Tokopedia & IKEA Indonesia) dengan Light Mode bersih agar foto furniture menonjol.
- **Lokasi Operasional Toko:** Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci, Kabupaten Pelalawan, Riau 28654 (Melayani Pangkalan Kerinci & sekitarnya).
- **Palet Warna (Tailwind CSS):**
  - Primary: Emerald Green (`emerald-700` / `#047857`, hover `emerald-800`).
  - Accent / Status Warning: Amber (`amber-600` / `#D97706`).
  - Background Utama: `slate-50`, Surface Card: `white` dengan border `slate-200` dan `shadow-sm`.
  - Text Utama: `slate-900`, Text Sekunder: `slate-500`.
- **Tipografi & Format:** Font sans-serif modern (`Inter` / `Plus Jakarta Sans`). Harga wajib diformat Rupiah (`Rp 1.850.000`).
- **Responsivitas:** Grid produk `grid-cols-2 md:grid-cols-3 lg:grid-cols-4`. Halaman Keranjang & Checkout menggunakan layout 2 kolom di desktop (kiri: konten/form, kanan: ringkasan sticky) dan 1 kolom di mobile.
- **Notifikasi:** Gunakan `sonner` (`toast.success`, `toast.error`) untuk setiap aksi user.
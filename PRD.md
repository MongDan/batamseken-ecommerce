# Product Requirements Document (PRD) - Batam Seken E-Commerce

## 1. Ringkasan Produk
**Batam Seken** adalah platform web e-commerce (B2C) penjualan furniture baru & berkualitas yang berlokasi di Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci, Kabupaten Pelalawan, Riau 28654. Pelanggan dapat menelusuri katalog online, memilih varian ukuran/warna, menambah barang ke keranjang belanja, melakukan checkout mandiri, mengunggah bukti pembayaran via Cloudinary, serta memantau status pengiriman pesanan.

## 2. Role Pengguna
1. **Guest (Pengunjung):** Dapat melihat katalog produk, mencari/filter kategori, dan membuka halaman detail produk. Diarahkan ke halaman Login/Register saat klik tambah ke keranjang atau beli sekarang.
2. **Customer (Pembeli):** Dapat register & login, mengelola keranjang belanja, mengisi alamat pengiriman, melakukan checkout mandiri, mengunggah bukti bayar (QRIS/Transfer Bank) ke Cloudinary, melacak status pesanan, dan mencetak invoice.
3. **Admin (Pemilik Toko):** Dapat mengakses Dashboard Admin (`/admin`) untuk mengelola produk & varian (CRUD + upload foto Cloudinary), memverifikasi bukti pembayaran pesanan, memperbarui status pengiriman, dan mengatur profil/QRIS/rekening toko.

## 3. Fitur Utama & Alur Pengguna (User Flows)

### A. Storefront & Katalog (`/`)
- **Navbar E-Commerce:** Logo Batam Seken, Search bar real-time, Ikon Keranjang dengan badge jumlah item, serta tombol Login/Register (atau menu Profil, "Pesanan Saya", dan tombol "Dashboard Admin" jika `role === 'admin'`).
- **Hero Banner & Filter:** Filter kategori (`Semua`, `Kasur`, `Lemari`, `Meja & Kursi`, `Sofa`, `Elektronik`) dan urutkan harga (`Terbaru`, `Termurah`, `Termahal`).
- **Kartu Produk:** Foto produk, badge kategori, nama produk, harga mulai dari, total sisa stok, dan badge "Stok Habis" jika stok = 0.

### B. Detail Produk (`/produk/:id`)
- Menampilkan foto produk, badge kondisi barang (`condition_note`), deskripsi, spesifikasi ukuran (`size`), warna (`color`), dan bahan (`material`).
- **Pemilih Varian:** Harga dan sisa stok berubah dinamis saat varian diklik.
- Tombol **"+ Tambah ke Keranjang"** dan **"Beli Sekarang"** (validasi `qty <= stock`).

### C. Keranjang Belanja (`/keranjang`)
- Daftar item milik user di tabel `cart_items` beserta foto, nama produk, varian, harga satuan, tombol `-` / `+` qty, dan tombol hapus item.
- Kalkulasi otomatis Subtotal & Total Belanja, serta tombol **"Lanjut ke Checkout"**.

### D. Checkout Mandiri (`/checkout`)
- Form Pengiriman: Nama Penerima (`recipient_name`), Nomor WhatsApp (`recipient_phone`), Alamat Lengkap Pengiriman (`shipping_address`), Catatan Opsional (`notes`).
- Metode Pengiriman (`shipping_method`): `Kurir Toko Batam Seken (Gratis Ongkir Area Pangkalan Kerinci)` atau `Ambil Sendiri di Toko`.
- Metode Pembayaran (`payment_method`): `TRANSFER` (Transfer Bank) atau `QRIS`.
- Saat klik **"Buat Pesanan"**:
  - Generate `invoice_no` unik format `INV-YYYYMMDD-XXXX`, simpan ke `orders` & `order_items`, kurangi `stock` pada `product_variants`, dan hapus item user dari `cart_items`.
  - Redirect langsung ke `/pesanan-saya`.

### E. Pesanan Saya & Upload Bukti Bayar (`/pesanan-saya`)
- Daftar pesanan milik pembeli dengan badge status:
  - `PENDING_PAYMENT` (Menunggu Pembayaran)
  - `WAITING_VERIFICATION` (Menunggu Verifikasi Admin)
  - `PROCESSING` (Sedang Diproses / Dikemas)
  - `SHIPPED` (Dalam Pengiriman)
  - `COMPLETED` (Selesai)
  - `CANCELLED` (Dibatalkan)
- Pada pesanan `PENDING_PAYMENT`, tampilkan detail pembayaran dari tabel `store_settings` (nomor rekening atau gambar `qris_image_url`) dan tombol **"Upload Bukti Pembayaran"** (upload ke Cloudinary lalu simpan `payment_proof_url` dan ubah status menjadi `WAITING_VERIFICATION`).
- Tombol **"Pesanan Diterima"** saat status `SHIPPED` (mengubah status menjadi `COMPLETED`).
- Tombol **"Lihat / Cetak Faktur"** (membuka `InvoiceModal` siap print `window.print()`).

### F. Dashboard Admin (`/admin`)
- Terproteksi khusus user dengan `role === 'admin'`.
- **Tab Ringkasan:** Total Omzet (status `PROCESSING`, `SHIPPED`, `COMPLETED`), Jumlah Pesanan Perlu Verifikasi (`WAITING_VERIFICATION`), dan Total Produk Aktif.
- **Tab Kelola Produk:** CRUD produk & multi-varian lengkap dengan tombol upload foto langsung ke Cloudinary.
- **Tab Kelola Pesanan:** Lihat daftar pesanan masuk, klik lihat foto bukti transfer (`payment_proof_url`), tombol **"Verifikasi Bayar"** (`PROCESSING`), tombol **"Kirim Barang"** (`SHIPPED`), dan tombol **"Batalkan Pesanan"** (`CANCELLED` + kembalikan `stock` varian).
- **Tab Pengaturan Toko:** Form ubah `store_name`, `store_phone`, `store_address`, `bank_name`, `bank_account_number`, `bank_account_holder`, serta upload gambar QRIS toko via Cloudinary (`qris_image_url`).
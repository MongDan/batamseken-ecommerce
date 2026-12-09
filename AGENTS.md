1. **Strict TypeScript Cleanliness:**
   - Jangan menulis `import React from 'react'` jika tidak dipakai langsung; gunakan named imports (`import { useState, useEffect } from 'react'`).
   - Pastikan nol unused variables/imports (`noUnusedLocals`).
   - Selalu jalankan `npm run build` di akhir setiap tahap untuk memastikan tidak ada error TypeScript.
2. **Cloudinary Upload Helper (`src/lib/cloudinary.ts`):**
   - Buat fungsi `uploadToCloudinary(file: File): Promise<string>` yang mengirim `FormData` (`file` dan `upload_preset: 'batamseken_upload'`) via `POST` ke `https://api.cloudinary.com/v1_1/vvudyl5l/image/upload` dan mengembalikan `data.secure_url`.
   - Gunakan helper ini untuk: (a) foto varian produk di Admin, (b) bukti pembayaran pembeli di `MyOrders.tsx`, dan (c) gambar QRIS toko di pengaturan Admin.
3. **Konfigurasi Vercel SPA:**
   - Sertakan file `vercel.json` di root folder berisi `{"rewrites": [{"source": "/(.*)", "destination": "/index.html"}]}`.
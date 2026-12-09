# Technical Architecture & Database Schema - Batam Seken E-Commerce

## 1. Tech Stack & Lokasi Operasional
- **Lokasi Toko (Batam Seken):** Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci, Kabupaten Pelalawan, Riau 28654
- **Frontend:** React 18 + TypeScript + Vite + React Router DOM v6
- **Styling & UI:** Tailwind CSS + Lucide React + Sonner
- **Backend & Database:** Supabase (`@supabase/supabase-js`) - PostgreSQL & Auth
- **Media Upload (Semua Gambar):** Cloudinary Unsigned Upload API
  - Cloud Name: `vvudyl5l`
  - Upload Preset: `batamseken_upload`
  - Endpoint: `https://api.cloudinary.com/v1_1/vvudyl5l/image/upload`

## 2. Struktur Folder Proyek
```text
src/
├── components/
│   ├── Navbar.tsx
│   ├── Footer.tsx
│   ├── ProductCard.tsx
│   ├── InvoiceModal.tsx
│   └── ProtectedRoute.tsx
├── context/
│   ├── AuthContext.tsx
│   └── CartContext.tsx
├── lib/
│   ├── supabase.ts
│   ├── cloudinary.ts
│   └── format.ts
├── pages/
│   ├── Home.tsx
│   ├── ProductDetail.tsx
│   ├── Cart.tsx
│   ├── Checkout.tsx
│   ├── MyOrders.tsx
│   ├── Login.tsx
│   ├── Register.tsx
│   └── admin/
│       └── AdminDashboard.tsx
├── types/
│   └── database.ts
├── App.tsx
└── main.tsx
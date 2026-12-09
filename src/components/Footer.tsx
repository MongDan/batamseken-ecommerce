import { Link } from 'react-router-dom';
import { Armchair, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Brand */}
          <div className="space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
                <Armchair className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Batam<span className="text-emerald-700">Seken</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-500">
              Toko furniture modern &amp; terlengkap di Pangkalan Kerinci, Kab.
              Pelalawan, Riau. Produk baru berkualitas, bergaransi resmi, dan
              harga bersahabat untuk hunian maupun kantor Anda.
            </p>
          </div>

          {/* Keunggulan & Layanan */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Layanan Batam Seken
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-500">
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Gratis Ongkir Kurir Toko Area Pangkalan Kerinci</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Produk Baru, Berkualitas &amp; Bergaransi</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Bisa Ambil Sendiri di Toko Jl. Akasia</span>
              </li>
            </ul>
          </div>

          {/* Kontak & Navigasi */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Kontak &amp; Akses Cepat
            </h3>
            <ul className="space-y-2 text-sm text-slate-500">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>WhatsApp Toko: 0812-7000-8899</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci,
                  Kabupaten Pelalawan, Riau 28654
                </span>
              </li>
            </ul>
            <div className="flex flex-wrap gap-3 pt-1 text-sm font-medium text-emerald-700">
              <Link to="/" className="hover:underline">
                Katalog
              </Link>
              <Link to="/keranjang" className="hover:underline">
                Keranjang
              </Link>
              <Link to="/pesanan-saya" className="hover:underline">
                Pesanan Saya
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
          <p>&copy; {new Date().getFullYear()} Batam Seken. Seluruh hak cipta dilindungi.</p>
          <p>Melayani Pengiriman Seluruh Wilayah Pangkalan Kerinci &amp; Sekitarnya</p>
        </div>
      </div>
    </footer>
  );
}

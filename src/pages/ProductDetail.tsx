import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ImageOff,
  LayoutDashboard,
  Loader2,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { Product, ProductVariant } from '../types/database';

function formatVariantLabel(variant: ProductVariant): string {
  const parts = [variant.size, variant.color].filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : 'Varian Standar';
}

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null
  );
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!id) return;

    let active = true;
    const loadProduct = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .eq('id', id)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        toast.error(error?.message || 'Produk tidak ditemukan.');
        setProduct(null);
        setLoading(false);
        return;
      }

      const loaded = data as Product;
      setProduct(loaded);

      const variants = loaded.product_variants ?? [];
      const firstAvailable =
        variants.find((v) => v.stock > 0) ?? variants[0] ?? null;

      setSelectedVariantId(firstAvailable?.id ?? null);
      setActiveImageUrl(firstAvailable?.image_url ?? null);
      setQty(1);
      setLoading(false);
    };

    void loadProduct();

    return () => {
      active = false;
    };
  }, [id]);

  const variants = product?.product_variants ?? [];

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null,
    [variants, selectedVariantId]
  );

  const galleryImages = useMemo(() => {
    const urls = new Set<string>();
    for (const v of variants) {
      if (v.image_url) urls.add(v.image_url);
    }
    return Array.from(urls);
  }, [variants]);

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant.id);
    if (variant.image_url) {
      setActiveImageUrl(variant.image_url);
    }
    setQty((prev) => {
      if (variant.stock <= 0) return 1;
      return Math.min(Math.max(1, prev), variant.stock);
    });
  };

  const handleAddToCart = async (buyNow: boolean) => {
    if (!selectedVariant) {
      toast.error('Silakan pilih varian terlebih dahulu.');
      return;
    }

    if (!user) {
      toast.info('Silakan masuk terlebih dahulu untuk berbelanja.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    if (isAdmin) {
      toast.error('Akun Admin tidak dapat melakukan pembelian produk.');
      return;
    }

    if (selectedVariant.stock <= 0) {
      toast.error('Maaf, stok varian ini sedang habis.');
      return;
    }

    if (qty > selectedVariant.stock) {
      toast.error(
        `Jumlah melebihi sisa stok tersedia (${selectedVariant.stock} unit).`
      );
      return;
    }

    setAdding(true);
    const result = await addToCart(
      selectedVariant.id,
      qty,
      selectedVariant.stock
    );
    setAdding(false);

    if (result.requiresAuth) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    if (result.ok && buyNow) {
      navigate('/keranjang');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-2xl bg-slate-200" />
          <div className="space-y-4">
            <div className="h-6 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-9 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-8 w-44 animate-pulse rounded bg-slate-200" />
            <div className="h-32 w-full animate-pulse rounded-xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Produk Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Produk mungkin sudah dihapus atau tautan tidak valid.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const displayedImage = activeImageUrl || galleryImages[0] || null;
  const currentStock = selectedVariant?.stock ?? 0;
  const isOutOfStock = !selectedVariant || currentStock <= 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Back / Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 sm:mb-6 sm:text-sm">
        <Link
          to="/"
          className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
        <span aria-hidden="true">/</span>
        <span className="shrink-0">{product.category}</span>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 truncate font-medium text-slate-800">
          {product.name}
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Product Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {displayedImage ? (
              <img
                src={displayedImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                <ImageOff className="h-12 w-12" />
                <span className="text-sm font-medium">Belum ada foto produk</span>
              </div>
            )}

            {product.condition_note && (
              <span className="absolute left-3.5 top-3.5 rounded-xl bg-amber-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                {product.condition_note}
              </span>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImageUrl(url)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    displayedImage === url
                      ? 'border-emerald-700 ring-2 ring-emerald-700/20'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info & Variant Selector */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                {product.category}
              </span>
              {product.condition_note && (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                  Kondisi: {product.condition_note}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
              <p className="text-2xl font-extrabold text-emerald-700 sm:text-3xl">
                {selectedVariant
                  ? formatRupiah(selectedVariant.price)
                  : 'Harga belum tersedia'}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  isOutOfStock
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isOutOfStock ? 'Stok Habis' : `Stok Tersedia: ${currentStock} unit`}
              </span>
            </div>

            {/* Variant Selector */}
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800">
                  Pilih Varian (Ukuran / Warna)
                </span>
                {selectedVariant && (
                  <span className="text-xs font-medium text-slate-500">
                    {formatVariantLabel(selectedVariant)}
                  </span>
                )}
              </div>

              {variants.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada varian terdaftar untuk produk ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {variants.map((variant) => {
                    const isSelected = selectedVariant?.id === variant.id;
                    const variantOut = variant.stock <= 0;

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleSelectVariant(variant)}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/15'
                            : 'border-slate-200 bg-white hover:border-emerald-300'
                        } ${variantOut ? 'opacity-65' : ''}`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {formatVariantLabel(variant)}
                          </p>
                          <p className="text-xs font-medium text-slate-500">
                            {variantOut ? 'Stok habis' : `Sisa ${variant.stock} unit`}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-emerald-700">
                          {formatRupiah(variant.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quantity & Action Buttons */}
            {isAdmin ? (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                    <div>
                      <p className="text-sm font-bold text-amber-900">
                        Anda sedang login sebagai Admin (Mode Pratinjau Katalog)
                      </p>
                      <p className="mt-0.5 text-xs text-amber-800/90">
                        Akun Admin hanya dapat melihat pratinjau produk dan tidak dapat melakukan pembelian.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/admin"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard Admin
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className="text-sm font-bold text-slate-800">Jumlah</span>
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      disabled={isOutOfStock || qty <= 1}
                      onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                      aria-label="Kurangi jumlah"
                      className="p-2.5 text-slate-600 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-[40px] text-center text-sm font-bold text-slate-900">
                      {isOutOfStock ? 0 : qty}
                    </span>
                    <button
                      type="button"
                      disabled={isOutOfStock || qty >= currentStock}
                      onClick={() =>
                        setQty((prev) => Math.min(currentStock, prev + 1))
                      }
                      aria-label="Tambah jumlah"
                      title={
                        isOutOfStock
                          ? 'Stok habis'
                          : qty >= currentStock
                            ? `Maksimal ${currentStock} unit`
                            : 'Tambah jumlah'
                      }
                      className="p-2.5 text-slate-600 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  {!isOutOfStock && qty >= currentStock && (
                    <span className="text-xs font-medium text-amber-700">
                      Maks. {currentStock} unit sesuai stok
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={adding || isOutOfStock}
                    onClick={() => void handleAddToCart(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-white px-4 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    {adding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShoppingCart className="h-4 w-4" />
                    )}
                    {isOutOfStock ? 'Stok Habis' : '+ Tambah ke Keranjang'}
                  </button>

                  <button
                    type="button"
                    disabled={adding || isOutOfStock}
                    onClick={() => void handleAddToCart(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {adding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                    {isOutOfStock ? 'Stok Habis' : 'Beli Sekarang'}
                  </button>
                </div>
              </div>
            )}

            {/* Trust Highlights */}
            <div className="mt-6 grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Gratis Ongkir Kurir Toko Area Pangkalan Kerinci</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Produk Baru &amp; Bergaransi Resmi Batam Seken</span>
              </div>
            </div>
          </div>

          {/* Specifications & Description */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Spesifikasi &amp; Deskripsi
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 border-b border-slate-100 pb-4 text-sm min-[380px]:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Ukuran</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedVariant?.size || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Warna</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedVariant?.color || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Bahan</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedVariant?.material || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Kondisi</dt>
                <dd className="font-semibold text-slate-900">
                  {product.condition_note || 'Baru & Bergaransi'}
                </dd>
              </div>
            </dl>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {product.description || 'Tidak ada deskripsi tambahan.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

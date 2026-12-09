import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  PackageSearch,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProductCard } from '../components/ProductCard';
import { supabase } from '../lib/supabase';
import type { Product } from '../types/database';

const CATEGORIES = [
  'Semua',
  'Kasur',
  'Lemari',
  'Meja & Kursi',
  'Sofa',
  'Elektronik',
] as const;

type SortOption = 'newest' | 'price_asc' | 'price_desc';

function getMinPrice(product: Product): number {
  const variants = product.product_variants ?? [];
  if (variants.length === 0) return Number.MAX_SAFE_INTEGER;
  return Math.min(...variants.map((v) => v.price));
}

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = (searchParams.get('q') ?? '').trim();
  const rawCategory = searchParams.get('kategori') ?? 'Semua';
  const selectedCategory = CATEGORIES.includes(
    rawCategory as (typeof CATEGORIES)[number]
  )
    ? rawCategory
    : 'Semua';

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setFetchError(null);

    const { data, error } = await supabase
      .from('products')
      .select('*, product_variants(*)')
      .order('created_at', { ascending: false });

    if (error) {
      setFetchError(error.message);
      toast.error('Gagal memuat katalog produk.');
      setLoading(false);
      return;
    }

    setProducts((data as Product[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.toLowerCase();

    const filtered = products.filter((product) => {
      if (product.is_active === false) return false;

      const matchesCategory =
        selectedCategory === 'Semua' || product.category === selectedCategory;

      if (!matchesCategory) return false;

      if (!normalizedQuery) return true;

      const variantMaterials = (product.product_variants ?? [])
        .map((variant) => variant.material ?? '')
        .join(' ');

      const searchableText = [
        product.name,
        product.category,
        product.description ?? '',
        product.condition_note ?? '',
        variantMaterials,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });

    const sorted = [...filtered];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => getMinPrice(a) - getMinPrice(b));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => getMinPrice(b) - getMinPrice(a));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    return sorted;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleSelectCategory = (category: string) => {
    const next = new URLSearchParams(searchParams);
    if (category === 'Semua') {
      next.delete('kategori');
    } else {
      next.set('kategori', category);
    }
    setSearchParams(next, { replace: true });
  };

  const handleResetFilters = () => {
    setSortBy('newest');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    next.delete('kategori');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-5 py-8 text-white shadow-sm sm:rounded-3xl sm:px-10 sm:py-14">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-50 backdrop-blur-sm sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>Toko Furniture Baru Terlengkap di Pangkalan Kerinci</span>
          </span>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Furniture Baru &amp; Berkualitas untuk Hunian Modern
          </h1>
          <p className="text-sm leading-relaxed text-emerald-50/90 sm:text-base">
            Temukan kasur, lemari, meja kerja, sofa, hingga elektronik rumah
            tangga terbaru, bergaransi, dan siap antar langsung ke seluruh
            wilayah Pangkalan Kerinci, Kab. Pelalawan, Riau.
          </p>

          <div className="flex flex-col items-start gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href="#katalog"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-50"
            >
              Jelajahi Katalog
            </a>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-emerald-100 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-amber-300" />
                Gratis Ongkir Pangkalan Kerinci
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-amber-300" />
                Produk Baru &amp; Bergaransi
              </span>
            </div>
          </div>
        </div>

        {/* Decorative circles */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 right-16 h-56 w-56 rounded-full bg-amber-400/15 blur-2xl" />
      </section>

      {/* Filter & Sort Bar */}
      <section id="katalog" className="mt-7 space-y-4 sm:mt-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
          {/* Category Pills */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleSelectCategory(category)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:text-emerald-700'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <span className="text-xs font-medium text-slate-500">
              {filteredProducts.length} produk ditemukan
            </span>
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <select
                aria-label="Urutkan produk"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm font-semibold text-slate-700 shadow-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Termurah</option>
                <option value="price_desc">Termahal</option>
              </select>
            </div>
          </div>
        </div>

        {/* Active Search Pill */}
        {searchQuery && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm">
            <p className="text-slate-700">
              Menampilkan hasil pencarian untuk{' '}
              <span className="font-bold text-emerald-800">
                &ldquo;{searchQuery}&rdquo;
              </span>
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Reset Filter
            </button>
          </div>
        )}
      </section>

      {/* Catalog Grid */}
      <section className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="aspect-[4/3] animate-pulse bg-slate-200" />
                <div className="space-y-2.5 p-4">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-slate-200" />
                  <div className="h-6 w-1/2 animate-pulse rounded bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
            <h2 className="text-lg font-bold text-slate-900">
              Gagal Memuat Katalog Produk
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {fetchError}
            </p>
            <button
              type="button"
              onClick={() => void fetchProducts()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <PackageSearch className="mx-auto mb-3 h-12 w-12 text-slate-300" />
            <h2 className="text-lg font-bold text-slate-900">
              Produk Tidak Ditemukan
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Coba ubah kata kunci pencarian atau pilih kategori lainnya.
            </p>
            {(selectedCategory !== 'Semua' ||
              searchQuery ||
              sortBy !== 'newest') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

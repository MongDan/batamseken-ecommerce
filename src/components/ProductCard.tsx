import { Link } from 'react-router-dom';
import { ImageOff } from 'lucide-react';
import { formatRupiah } from '../lib/format';
import type { Product } from '../types/database';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const variants = product.product_variants ?? [];
  const totalStock = variants.reduce((sum, variant) => sum + variant.stock, 0);
  const isOutOfStock = variants.length === 0 || totalStock <= 0;

  const minPrice =
    variants.length > 0
      ? Math.min(...variants.map((variant) => variant.price))
      : 0;

  const thumbnailUrl =
    variants.find((variant) => Boolean(variant.image_url))?.image_url ?? null;

  return (
    <Link
      to={`/produk/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
    >
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={product.name}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              isOutOfStock ? 'opacity-60 grayscale-[35%]' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs font-medium">Belum ada foto</span>
          </div>
        )}

        {/* Category Badge */}
        <span className="absolute left-2.5 top-2.5 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-sm backdrop-blur-sm">
          {product.category}
        </span>

        {/* Out of Stock Badge */}
        {isOutOfStock && (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            Stok Habis
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div className="space-y-1.5">
          {product.condition_note && (
            <span className="inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              {product.condition_note}
            </span>
          )}
          <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900 group-hover:text-emerald-700 sm:text-base">
            {product.name}
          </h3>
        </div>

        <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5">
          <p className="text-[11px] font-medium text-slate-500">Mulai dari</p>
          <p className="text-base font-extrabold text-emerald-700 sm:text-lg">
            {minPrice > 0 ? formatRupiah(minPrice) : 'Hubungi Admin'}
          </p>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {variants.length} {variants.length === 1 ? 'varian' : 'varian'}
            </span>
            <span
              className={`font-semibold ${
                isOutOfStock ? 'text-rose-600' : 'text-slate-600'
              }`}
            >
              {isOutOfStock ? 'Stok Habis' : `Stok: ${totalStock}`}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

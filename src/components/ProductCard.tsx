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
        <span className="absolute left-2 top-2 max-w-[65%] truncate rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shadow-sm backdrop-blur-sm sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
          {product.category}
        </span>

        {/* Out of Stock Badge */}
        {isOutOfStock && (
          <span className="absolute right-2 top-2 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm sm:right-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
            Stok Habis
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div className="space-y-1.5">
          {product.condition_note && (
            <span className="inline-block max-w-full truncate rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 sm:text-[11px]">
              {product.condition_note}
            </span>
          )}
          <h3 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 group-hover:text-emerald-700 min-[400px]:text-sm sm:text-base">
            {product.name}
          </h3>
        </div>

        <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 sm:mt-3 sm:pt-2.5">
          <p className="text-[10px] font-medium text-slate-500 sm:text-[11px]">
            Mulai dari
          </p>
          <p className="text-sm font-extrabold text-emerald-700 min-[400px]:text-base sm:text-lg">
            {minPrice > 0 ? formatRupiah(minPrice) : 'Hubungi Admin'}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 sm:text-xs">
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

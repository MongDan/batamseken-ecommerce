import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ImageOff,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../lib/format';
import type { CartItem } from '../types/database';

function getVariantLabel(item: CartItem): string {
  const variant = item.product_variants;
  if (!variant) return 'Varian tidak tersedia';
  const parts = [variant.size, variant.color, variant.material].filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : 'Varian Standar';
}

export function Cart() {
  const navigate = useNavigate();
  const { items, totalItems, subtotal, loading, updateQty, removeFromCart } =
    useCart();
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [itemToRemove, setItemToRemove] = useState<CartItem | null>(null);

  const hasInvalidStock = items.some((item) => {
    const stock = item.product_variants?.stock ?? 0;
    return stock <= 0 || item.qty > stock;
  });

  const handleQtyChange = async (
    cartItemId: string,
    nextQty: number,
    stock: number
  ) => {
    setBusyItemId(cartItemId);
    await updateQty(cartItemId, nextQty, stock);
    setBusyItemId(null);
  };

  const handleRemove = async (cartItemId: string) => {
    setBusyItemId(cartItemId);
    await removeFromCart(cartItemId);
    setBusyItemId(null);
    setItemToRemove(null);
  };

  if (loading && items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center py-16 text-sm font-semibold text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" />
          Memuat keranjang belanja...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Keranjang Belanja
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Periksa kembali varian dan jumlah barang sebelum checkout.
          </p>
        </div>
        <Link
          to="/"
          className="text-sm font-semibold text-emerald-700 hover:underline"
        >
          + Lanjut Belanja
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-bold text-slate-900">
            Keranjang Anda Masih Kosong
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Yuk jelajahi furniture baru &amp; berkualitas pilihan di Batam Seken!
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
          >
            Lihat Katalog Produk
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Cart Items */}
          <div className="space-y-4 lg:col-span-8">
            {items.map((item) => {
              const variant = item.product_variants;
              const product = variant?.products;
              const stock = variant?.stock ?? 0;
              const price = variant?.price ?? 0;
              const isBusy = busyItemId === item.id;
              const stockIssue = stock <= 0 || item.qty > stock;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 sm:gap-4">
                    <Link
                      to={product ? `/produk/${product.id}` : '/'}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-100 sm:w-24"
                    >
                      {variant?.image_url ? (
                        <img
                          src={variant.image_url}
                          alt={product?.name ?? 'Produk'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <ImageOff className="h-6 w-6" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 space-y-1">
                      <Link
                        to={product ? `/produk/${product.id}` : '/'}
                        className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-emerald-700 sm:text-base"
                      >
                        {product?.name ?? 'Produk tidak ditemukan'}
                      </Link>
                      <p className="text-xs font-medium text-slate-500">
                        Varian: {getVariantLabel(item)}
                      </p>
                      <p className="text-sm font-bold text-emerald-700">
                        {formatRupiah(price)}
                      </p>
                      {stockIssue ? (
                        <p className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {stock <= 0
                            ? 'Stok habis, hapus item ini'
                            : `Stok tersisa ${stock} unit`}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Stok tersedia: {stock} unit
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quantity & Remove */}
                  <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <p className="text-base font-extrabold text-slate-900">
                      {formatRupiah(price * item.qty)}
                    </p>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          disabled={isBusy || item.qty <= 1}
                          onClick={() =>
                            void handleQtyChange(item.id, item.qty - 1, stock)
                          }
                          aria-label="Kurangi jumlah"
                          className="p-2 text-slate-600 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[32px] text-center text-sm font-bold text-slate-900">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy || stock <= 0 || item.qty >= stock}
                          onClick={() =>
                            void handleQtyChange(item.id, item.qty + 1, stock)
                          }
                          aria-label="Tambah jumlah"
                          title={
                            stock <= 0
                              ? 'Stok habis'
                              : item.qty >= stock
                                ? `Maksimal stok tersedia (${stock} unit)`
                                : 'Tambah jumlah'
                          }
                          className="p-2 text-slate-600 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setItemToRemove(item)}
                        aria-label="Hapus item"
                        className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {stock > 0 && item.qty === stock && (
                      <span className="text-[11px] font-medium text-amber-700">
                        Maks. stok tercapai
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Sticky Summary */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="text-lg font-extrabold text-slate-900">
                Ringkasan Belanja
              </h2>

              <dl className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <dt>Total Barang</dt>
                  <dd className="font-semibold text-slate-900">
                    {totalItems} unit
                  </dd>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <dt>Subtotal Produk</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatRupiah(subtotal)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <dt>Ongkos Kirim Pangkalan Kerinci</dt>
                  <dd className="font-semibold text-emerald-700">Gratis</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-base font-bold text-slate-900">
                  Total Belanja
                </span>
                <span className="text-xl font-extrabold text-emerald-700">
                  {formatRupiah(subtotal)}
                </span>
              </div>

              {hasInvalidStock && (
                <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  Ada item yang stoknya habis atau melebihi stok tersedia. Mohon
                  sesuaikan sebelum checkout.
                </p>
              )}

              <button
                type="button"
                disabled={hasInvalidStock || items.length === 0}
                onClick={() => navigate('/checkout')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Lanjut ke Checkout
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(itemToRemove)}
        variant="danger"
        title="Hapus Item dari Keranjang?"
        message={`Yakin ingin menghapus "${
          itemToRemove?.product_variants?.products?.name ?? 'produk ini'
        }" dari keranjang belanja Anda?`}
        confirmLabel="Ya, Hapus"
        loading={Boolean(itemToRemove) && busyItemId === itemToRemove?.id}
        onConfirm={async () => {
          if (itemToRemove) {
            await handleRemove(itemToRemove.id);
          }
        }}
        onCancel={() => {
          if (!busyItemId) setItemToRemove(null);
        }}
      />
    </div>
  );
}

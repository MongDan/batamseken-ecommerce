import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Eye,
  ImageOff,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaymentGatewayModal } from '../components/PaymentGatewayModal';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../lib/format';
import { supabase } from '../lib/supabase';
import type {
  Order,
  OrderItem,
  OrderStatus,
  StoreSettings,
} from '../types/database';

interface MyOrdersLocationState {
  openPaymentOrderId?: string;
}

type OrderFilterTab =
  | 'ALL'
  | 'PENDING_PAYMENT'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED';

const FILTER_TABS: Array<{ value: OrderFilterTab; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'PENDING_PAYMENT', label: 'Belum Bayar' },
  { value: 'PROCESSING', label: 'Diproses' },
  { value: 'SHIPPED', label: 'Dikirim' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
];

const STATUS_BADGES: Partial<
  Record<OrderStatus, { label: string; className: string }>
> = {
  PENDING_PAYMENT: {
    label: 'Belum Bayar',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  PROCESSING: {
    label: 'Diproses',
    className: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
  SHIPPED: {
    label: 'Dikirim',
    className: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  },
  COMPLETED: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
};

function OrderItemThumbnail({
  imageUrl,
  alt,
}: {
  imageUrl?: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-400 sm:h-20 sm:w-20">
        <ImageOff className="h-6 w-6" />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-slate-100 object-cover sm:h-20 sm:w-20"
    />
  );
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="h-4 w-32 animate-pulse rounded bg-slate-200 sm:w-36" />
              <div className="h-4 w-20 animate-pulse rounded bg-slate-100 sm:w-24" />
            </div>
            <div className="h-6 w-24 animate-pulse rounded-full bg-slate-200" />
          </div>

          <div className="flex items-center gap-3.5 py-4 sm:gap-4">
            <div className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-slate-200 sm:h-20 sm:w-20" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-1/3 animate-pulse rounded bg-slate-100" />
              <div className="h-3.5 w-1/4 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="hidden h-5 w-24 animate-pulse rounded bg-slate-200 sm:block" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-200 sm:w-36" />
            <div className="flex gap-2">
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200 sm:w-28" />
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200 sm:w-28" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MyOrders() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<OrderFilterTab>('ALL');
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(
    null
  );
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(
    null
  );
  const [buyingAgainOrderId, setBuyingAgainOrderId] = useState<string | null>(
    null
  );
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [confirmReceiveOrder, setConfirmReceiveOrder] = useState<Order | null>(
    null
  );
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<Order | null>(
    null
  );

  const fetchOrdersAndSettings = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [ordersRes, settingsRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*, order_items(*, product_variants(id, product_id, image_url))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('store_settings').select('*').limit(1).maybeSingle(),
    ]);

    if (ordersRes.error) {
      toast.error('Gagal memuat daftar pesanan.');
    } else {
      setOrders((ordersRes.data as Order[]) ?? []);
    }

    if (!settingsRes.error && settingsRes.data) {
      setStoreSettings(settingsRes.data as StoreSettings);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    void fetchOrdersAndSettings();
  }, [fetchOrdersAndSettings]);

  // Auto-open PaymentGatewayModal when redirected from Checkout
  useEffect(() => {
    const state = location.state as MyOrdersLocationState | null;
    const targetOrderId = state?.openPaymentOrderId;
    if (!targetOrderId || loading || orders.length === 0) return;

    const matched = orders.find(
      (order) =>
        order.id === targetOrderId && order.status === 'PENDING_PAYMENT'
    );
    if (matched) {
      setPaymentOrder(matched);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, loading, orders, navigate]);

  const tabCounts = useMemo(() => {
    const counts: Record<OrderFilterTab, number> = {
      ALL: orders.length,
      PENDING_PAYMENT: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    for (const order of orders) {
      if (order.status in counts) {
        counts[order.status as OrderFilterTab] += 1;
      }
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    return orders.filter((order) => order.status === activeTab);
  }, [orders, activeTab]);

  const handleMarkReceived = async (orderId: string) => {
    setCompletingOrderId(orderId);
    const { error } = await supabase
      .from('orders')
      .update({ status: 'COMPLETED' })
      .eq('id', orderId);

    setCompletingOrderId(null);

    if (error) {
      toast.error('Gagal memperbarui status pesanan.');
      return;
    }

    toast.success('Terima kasih! Pesanan telah ditandai selesai.');
    setConfirmReceiveOrder(null);
    await fetchOrdersAndSettings();
  };

  const handleCancelOrder = async (order: Order) => {
    setCancellingOrderId(order.id);
    try {
      const { error: cancelError } = await supabase
        .from('orders')
        .update({ status: 'CANCELLED' })
        .eq('id', order.id);

      if (cancelError) throw new Error(cancelError.message);

      const orderItems = order.order_items ?? [];
      if (orderItems.length > 0) {
        const variantIds = Array.from(
          new Set(orderItems.map((item) => item.variant_id))
        );
        const { data: currentVariants } = await supabase
          .from('product_variants')
          .select('id, stock')
          .in('id', variantIds);

        const stockMap = new Map(
          (currentVariants ?? []).map((variant) => [variant.id, variant.stock])
        );

        for (const item of orderItems) {
          const currentStock = stockMap.get(item.variant_id);
          if (typeof currentStock === 'number') {
            const restoredStock = currentStock + item.qty;
            stockMap.set(item.variant_id, restoredStock);
            await supabase
              .from('product_variants')
              .update({ stock: restoredStock })
              .eq('id', item.variant_id);
          }
        }
      }

      toast.success(`Pesanan ${order.invoice_no} berhasil dibatalkan.`);
      setConfirmCancelOrder(null);
      await fetchOrdersAndSettings();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membatalkan pesanan.';
      toast.error(message);
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleBuyAgain = async (order: Order) => {
    const orderItems = order.order_items ?? [];
    if (orderItems.length === 0) return;

    setBuyingAgainOrderId(order.id);
    try {
      const variantIds = Array.from(
        new Set(orderItems.map((item) => item.variant_id))
      );
      const { data: variants, error } = await supabase
        .from('product_variants')
        .select('id, stock, product_id')
        .in('id', variantIds);

      if (error || !variants) {
        throw new Error('Gagal memeriksa ketersediaan stok produk.');
      }

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      let addedCount = 0;

      for (const item of orderItems) {
        const variant = variantMap.get(item.variant_id);
        if (!variant || variant.stock <= 0) continue;
        const qtyToAdd = Math.min(item.qty, variant.stock);
        const result = await addToCart(variant.id, qtyToAdd, variant.stock);
        if (result.ok) {
          addedCount += 1;
        }
      }

      if (addedCount === 0) {
        const fallbackProductId =
          orderItems[0]?.product_variants?.product_id ?? null;
        if (fallbackProductId) {
          toast.info('Stok varian sebelumnya habis, melihat halaman produk.');
          navigate(`/produk/${fallbackProductId}`);
        } else {
          toast.error('Maaf, stok produk pada pesanan ini sedang habis.');
        }
        return;
      }

      navigate('/keranjang');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memproses Beli Lagi.';
      toast.error(message);
    } finally {
      setBuyingAgainOrderId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Pesanan Saya
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau status transaksi, pembayaran, dan pengiriman pesanan Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchOrdersAndSettings()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-700 hover:text-emerald-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto border-b border-slate-200 px-4 pb-3 sm:mx-0 sm:px-0">
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab.value;
          const count = tabCounts[tab.value];
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:text-emerald-700'
              }`}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <Package className="mx-auto mb-3 h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-bold text-slate-900">
            Belum Ada Pesanan
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Pesanan yang Anda buat akan muncul di sini.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-bold text-slate-900">
            Belum Ada Pesanan di Status Ini
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Coba pilih tab status lainnya untuk melihat riwayat pesanan Anda.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Lihat Semua Pesanan
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const badge = STATUS_BADGES[order.status] ?? {
              label: order.status,
              className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
            };
            const orderItems = order.order_items ?? [];
            const firstItem: OrderItem | undefined = orderItems[0];
            const extraItemsCount = Math.max(0, orderItems.length - 1);
            const isCompleting = completingOrderId === order.id;
            const isCancelling = cancellingOrderId === order.id;
            const isBuyingAgain = buyingAgainOrderId === order.id;
            const orderDate = new Date(order.created_at).toLocaleString(
              'id-ID',
              {
                dateStyle: 'medium',
                timeStyle: 'short',
              }
            );

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300"
              >
                {/* Bagian Atas: Nomor Invoice, Tanggal & Status */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5 sm:py-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                      <ShoppingBag className="h-4 w-4 text-emerald-700" />
                      <span>{order.invoice_no}</span>
                    </div>
                    <span className="text-slate-300">&bull;</span>
                    <span className="text-xs text-slate-500">{orderDate}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.payment_proof_url === 'SIMULATED_GATEWAY_PAID' && (
                      <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex">
                        <ShieldCheck className="h-3 w-3" />
                        Batam Seken Pay
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>

                {/* Bagian Tengah: Produk Utama + Thumbnail + "+N produk lainnya" */}
                <div className="px-4 py-3.5 sm:px-5 sm:py-4">
                  {firstItem ? (
                    <div className="flex items-start gap-3.5 sm:gap-4">
                      <OrderItemThumbnail
                        imageUrl={firstItem.product_variants?.image_url}
                        alt={firstItem.product_name_snapshot}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <div className="min-w-0">
                            {firstItem.product_variants?.product_id ? (
                              <Link
                                to={`/produk/${firstItem.product_variants.product_id}`}
                                className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-emerald-700 sm:text-base"
                              >
                                {firstItem.product_name_snapshot}
                              </Link>
                            ) : (
                              <p className="line-clamp-2 text-sm font-bold text-slate-900 sm:text-base">
                                {firstItem.product_name_snapshot}
                              </p>
                            )}

                            {firstItem.variant_snapshot && (
                              <p className="mt-0.5 text-xs font-medium text-slate-500">
                                Varian: {firstItem.variant_snapshot}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-slate-600">
                              {firstItem.qty} &times;{' '}
                              {formatRupiah(firstItem.price)}
                            </p>
                          </div>

                          <p className="shrink-0 text-sm font-bold text-slate-800">
                            {formatRupiah(firstItem.price * firstItem.qty)}
                          </p>
                        </div>

                        {extraItemsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setDetailOrder(order)}
                            className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <span>+{extraItemsCount} produk lainnya</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Detail produk tidak tersedia.
                    </p>
                  )}

                  {/* Quick Shipping Summary */}
                  <div className="mt-3.5 flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <Truck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span className="truncate">
                      {order.shipping_method} &bull; {order.recipient_name}
                    </span>
                  </div>
                </div>

                {/* Bagian Bawah: Total Belanja & Tombol Aksi */}
                <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div>
                    <span className="block text-xs text-slate-500">
                      Total Belanja ({orderItems.reduce((s, i) => s + i.qty, 0)}{' '}
                      barang)
                    </span>
                    <span className="text-base font-extrabold text-emerald-700 sm:text-lg">
                      {formatRupiah(order.total_amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailOrder(order)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-700 sm:flex-initial"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail Pesanan
                    </button>

                    {order.status === 'PENDING_PAYMENT' && (
                      <>
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => setConfirmCancelOrder(order)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 sm:flex-initial"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Batalkan
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentOrder(order)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 sm:w-auto"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Bayar Sekarang
                        </button>
                      </>
                    )}

                    {order.status === 'SHIPPED' && (
                      <button
                        type="button"
                        disabled={isCompleting}
                        onClick={() => setConfirmReceiveOrder(order)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60 sm:flex-initial"
                      >
                        {isCompleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Pesanan Diterima
                      </button>
                    )}

                    {(order.status === 'COMPLETED' ||
                      order.status === 'CANCELLED') && (
                      <button
                        type="button"
                        disabled={isBuyingAgain}
                        onClick={() => void handleBuyAgain(order)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60 sm:flex-initial"
                      >
                        {isBuyingAgain ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Beli Lagi
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Pesanan Modal */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Detail Pesanan
                </h2>
                <p className="text-xs text-slate-500">
                  {detailOrder.invoice_no}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                aria-label="Tutup detail pesanan"
                className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-4 sm:p-6">
              {/* Status & Payment */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Status Pesanan
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {STATUS_BADGES[detailOrder.status]?.label ??
                      detailOrder.status}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-medium text-slate-500">
                    Metode Pembayaran
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {detailOrder.payment_method === 'QRIS'
                      ? 'QRIS'
                      : 'Transfer Bank (VA)'}
                  </p>
                </div>
              </div>

              {/* Address */}
              <div className="space-y-1.5 rounded-xl border border-slate-200 p-4 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-bold text-slate-900">
                  <MapPin className="h-4 w-4 text-emerald-700" />
                  Alamat &amp; Pengiriman
                </p>
                <p className="font-semibold text-slate-800">
                  {detailOrder.recipient_name} ({detailOrder.recipient_phone})
                </p>
                <p>{detailOrder.shipping_address}</p>
                <p>
                  <span className="font-semibold text-slate-700">Kurir:</span>{' '}
                  {detailOrder.shipping_method}
                </p>
                {detailOrder.notes && (
                  <p>
                    <span className="font-semibold text-slate-700">
                      Catatan:
                    </span>{' '}
                    {detailOrder.notes}
                  </p>
                )}
              </div>

              {/* All Items */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Daftar Produk ({(detailOrder.order_items ?? []).length})
                </p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3 sm:px-4">
                  {(detailOrder.order_items ?? []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 py-3 text-sm sm:items-center"
                    >
                      <OrderItemThumbnail
                        imageUrl={item.product_variants?.image_url}
                        alt={item.product_name_snapshot}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">
                            {item.product_name_snapshot}
                          </p>
                          {item.variant_snapshot && (
                            <p className="text-xs text-slate-500">
                              {item.variant_snapshot}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-slate-600">
                            {item.qty} &times; {formatRupiah(item.price)}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-slate-900">
                          {formatRupiah(item.price * item.qty)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="text-sm font-bold text-slate-900">
                  Total Belanja
                </span>
                <span className="text-lg font-extrabold text-emerald-700">
                  {formatRupiah(detailOrder.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <PaymentGatewayModal
        order={paymentOrder}
        storeSettings={storeSettings}
        onSuccess={fetchOrdersAndSettings}
        onClose={() => setPaymentOrder(null)}
      />

      <ConfirmModal
        isOpen={Boolean(confirmReceiveOrder)}
        variant="success"
        title="Konfirmasi Pesanan Diterima"
        message={`Apakah Anda yakin sudah menerima pesanan ${
          confirmReceiveOrder?.invoice_no ?? ''
        } dengan baik? Status pesanan akan ditandai Selesai.`}
        confirmLabel="Ya, Pesanan Diterima"
        loading={
          Boolean(confirmReceiveOrder) &&
          completingOrderId === confirmReceiveOrder?.id
        }
        onConfirm={async () => {
          if (confirmReceiveOrder) {
            await handleMarkReceived(confirmReceiveOrder.id);
          }
        }}
        onCancel={() => {
          if (!completingOrderId) setConfirmReceiveOrder(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(confirmCancelOrder)}
        variant="danger"
        title="Batalkan Pesanan?"
        message={`Yakin ingin membatalkan pesanan ${
          confirmCancelOrder?.invoice_no ?? ''
        }? Stok produk akan dikembalikan otomatis.`}
        confirmLabel="Ya, Batalkan"
        loading={
          Boolean(confirmCancelOrder) &&
          cancellingOrderId === confirmCancelOrder?.id
        }
        onConfirm={async () => {
          if (confirmCancelOrder) {
            await handleCancelOrder(confirmCancelOrder);
          }
        }}
        onCancel={() => {
          if (!cancellingOrderId) setConfirmCancelOrder(null);
        }}
      />
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Home,
  Loader2,
  QrCode,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatRupiah } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { CartItem, PaymentMethod } from '../types/database';

const SHIPPING_OPTIONS = [
  {
    value: 'Kurir Toko Batam Seken (Gratis Ongkir Area Pangkalan Kerinci)',
    label: 'Kurir Toko Batam Seken (Gratis Ongkir Area Pangkalan Kerinci)',
    description:
      'Diantar langsung oleh armada Batam Seken ke wilayah Pangkalan Kerinci dan sekitarnya.',
    icon: Truck,
  },
  {
    value: 'Ambil Sendiri di Toko',
    label: 'Ambil Sendiri di Toko',
    description:
      'Ambil langsung di toko Jl. Akasia, Pangkalan Kerinci Barat, Kab. Pelalawan, Riau 28654.',
    icon: Store,
  },
] as const;

function generateInvoiceNo(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const randomDigits = String(Math.floor(1000 + Math.random() * 9000));
  return `INV-${yyyy}${mm}${dd}-${randomDigits}`;
}

function buildVariantSnapshot(item: CartItem): string {
  const variant = item.product_variants;
  if (!variant) return 'Varian Standar';
  const parts = [variant.size, variant.color, variant.material].filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : 'Varian Standar';
}

export function Checkout() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { items, subtotal, loading: cartLoading, fetchCart, clearCart } =
    useCart();

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [shippingMethod, setShippingMethod] = useState<string>(
    SHIPPING_OPTIONS[0].value
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TRANSFER');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setRecipientName((prev) => prev || profile.full_name || '');
      setRecipientPhone((prev) => prev || profile.phone || '');
    }
  }, [profile]);

  const isPickup = shippingMethod === 'Ambil Sendiri di Toko';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error('Silakan masuk terlebih dahulu.');
      navigate('/login');
      return;
    }

    if (items.length === 0) {
      toast.error('Keranjang Anda kosong.');
      navigate('/keranjang');
      return;
    }

    if (!recipientName.trim() || !recipientPhone.trim()) {
      toast.error('Mohon lengkapi nama penerima dan nomor WhatsApp.');
      return;
    }

    if (!isPickup && !shippingAddress.trim()) {
      toast.error(
        'Mohon isi alamat lengkap pengiriman di Pangkalan Kerinci dan sekitarnya.'
      );
      return;
    }

    setSubmitting(true);

    try {
      const variantIds = items.map((item) => item.variant_id);
      const { data: latestVariants, error: variantError } = await supabase
        .from('product_variants')
        .select('id, stock, price')
        .in('id', variantIds);

      if (variantError || !latestVariants) {
        throw new Error(
          variantError?.message || 'Gagal memverifikasi stok produk.'
        );
      }

      const variantMap = new Map(
        latestVariants.map((variant) => [variant.id, variant])
      );

      let verifiedTotal = 0;
      for (const item of items) {
        const latest = variantMap.get(item.variant_id);
        const productName =
          item.product_variants?.products?.name ?? 'Produk pilihan';

        if (!latest || latest.stock < item.qty) {
          await fetchCart();
          throw new Error(
            `Stok ${productName} tidak mencukupi (tersisa ${
              latest?.stock ?? 0
            } unit).`
          );
        }
        verifiedTotal += latest.price * item.qty;
      }

      const invoiceNo = generateInvoiceNo();
      const finalAddress = isPickup
        ? shippingAddress.trim() || 'Ambil Sendiri di Toko Batam Seken'
        : shippingAddress.trim();

      const { data: createdOrder, error: orderError } = await supabase
        .from('orders')
        .insert({
          invoice_no: invoiceNo,
          user_id: user.id,
          recipient_name: recipientName.trim(),
          recipient_phone: recipientPhone.trim(),
          shipping_address: finalAddress,
          shipping_method: shippingMethod,
          payment_method: paymentMethod,
          notes: notes.trim() || null,
          total_amount: verifiedTotal,
          status: 'PENDING_PAYMENT',
        })
        .select('id, invoice_no')
        .single();

      if (orderError || !createdOrder) {
        throw new Error(orderError?.message || 'Gagal membuat pesanan.');
      }

      const orderItemsPayload = items.map((item) => {
        const latest = variantMap.get(item.variant_id);
        const unitPrice = latest?.price ?? item.product_variants?.price ?? 0;
        return {
          order_id: createdOrder.id,
          variant_id: item.variant_id,
          product_name_snapshot:
            item.product_variants?.products?.name ?? 'Furniture Batam Seken',
          variant_snapshot: buildVariantSnapshot(item),
          price: unitPrice,
          qty: item.qty,
          subtotal: unitPrice * item.qty,
        };
      });

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItemsPayload);

      if (itemsError) {
        const { error: rollbackError } = await supabase
          .from('orders')
          .delete()
          .eq('id', createdOrder.id);

        if (rollbackError) {
          console.error(
            'Failed rolling back orphan order:',
            rollbackError.message
          );
        }

        throw new Error(
          itemsError.message || 'Gagal menyimpan detail item pesanan.'
        );
      }

      // Reduce variant stock for each item
      for (const item of items) {
        const latest = variantMap.get(item.variant_id);
        if (!latest) continue;
        const nextStock = Math.max(0, latest.stock - item.qty);
        const { error: stockError } = await supabase
          .from('product_variants')
          .update({ stock: nextStock })
          .eq('id', item.variant_id);

        if (stockError) {
          console.error('Failed updating stock:', stockError.message);
        }
      }

      await clearCart();

      toast.success(
        `Pesanan ${createdOrder.invoice_no} berhasil dibuat! Lanjutkan pembayaran di kasir.`
      );
      navigate('/pesanan-saya', {
        replace: true,
        state: { openPaymentOrderId: createdOrder.id },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat checkout.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (cartLoading && items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-emerald-700" />
        <p className="mt-2 text-sm text-slate-500">Memuat data checkout...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-slate-300" />
          <h1 className="text-xl font-extrabold text-slate-900">
            Tidak Ada Item untuk Checkout
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Keranjang Anda masih kosong. Silakan pilih produk terlebih dahulu.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
          >
            <Home className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            •
          </span>
          <Link
            to="/keranjang"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-emerald-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Keranjang
          </Link>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Checkout Mandiri
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Lengkapi informasi pengiriman dan pilih metode pembayaran.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left Column: Form */}
        <div className="space-y-6 lg:col-span-7">
          {/* Recipient & Address */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              1. Informasi Penerima &amp; Alamat
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="recipient-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Nama Penerima <span className="text-rose-500">*</span>
                </label>
                <input
                  id="recipient-name"
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Nama lengkap penerima"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="recipient-phone"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Nomor WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  id="recipient-phone"
                  type="tel"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="shipping-address"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Alamat Lengkap Pengiriman{' '}
                {!isPickup && <span className="text-rose-500">*</span>}
              </label>
              <textarea
                id="shipping-address"
                rows={3}
                required={!isPickup}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder={
                  isPickup
                    ? 'Opsional (Anda memilih ambil sendiri di toko Batam Seken)'
                    : 'Contoh: Jl. Akasia No. 12, Pangkalan Kerinci, Kab. Pelalawan, Riau'
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div className="mt-4">
              <label
                htmlFor="order-notes"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Catatan Opsional
              </label>
              <input
                id="order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Patokan rumah, jam pengantaran yang diinginkan, dll."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>
          </section>

          {/* Shipping Method */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              2. Metode Pengiriman
            </h2>
            <div className="mt-4 space-y-3">
              {SHIPPING_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = shippingMethod === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setShippingMethod(option.value)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition sm:gap-3.5 sm:p-4 ${
                      active
                        ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/15'
                        : 'border-slate-200 bg-white hover:border-emerald-300'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900">
                        {option.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {option.description}
                      </p>
                    </div>
                    {active && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              3. Metode Pembayaran
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('TRANSFER')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'TRANSFER'
                    ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/15'
                    : 'border-slate-200 bg-white hover:border-emerald-300'
                }`}
              >
                <Building2
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    paymentMethod === 'TRANSFER'
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Transfer Bank (Virtual Account)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Virtual Account otomatis via Batam Seken Pay
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('QRIS')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'QRIS'
                    ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/15'
                    : 'border-slate-200 bg-white hover:border-emerald-300'
                }`}
              >
                <QrCode
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    paymentMethod === 'QRIS'
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">QRIS</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Scan QRIS instan via Batam Seken Pay
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Order Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Ringkasan Pesanan
            </h2>

            <div className="mt-4 max-h-80 space-y-3 overflow-y-auto border-b border-slate-100 pb-4 pr-1">
              {items.map((item) => {
                const price = item.product_variants?.price ?? 0;
                const name =
                  item.product_variants?.products?.name ?? 'Produk pilihan';
                return (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {buildVariantSnapshot(item)} &times; {item.qty}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-slate-800">
                      {formatRupiah(price * item.qty)}
                    </span>
                  </div>
                );
              })}
            </div>

            <dl className="mt-4 space-y-2.5 border-b border-slate-100 pb-4 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Subtotal Produk</dt>
                <dd className="font-semibold text-slate-900">
                  {formatRupiah(subtotal)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Biaya Pengiriman</dt>
                <dd className="font-semibold text-emerald-700">Gratis</dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">
                Total Tagihan
              </span>
              <span className="text-xl font-extrabold text-emerald-700">
                {formatRupiah(subtotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Membuat Pesanan...
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Buat Pesanan
                </>
              )}
            </button>

            <p className="mt-3 text-center text-xs text-slate-500">
              Nomor faktur dan instruksi pembayaran akan langsung tersedia di
              halaman Pesanan Saya.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}

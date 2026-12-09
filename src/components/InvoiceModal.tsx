import { Armchair, Printer, X } from 'lucide-react';
import { formatRupiah } from '../lib/format';
import type { Order, OrderStatus, StoreSettings } from '../types/database';

interface InvoiceModalProps {
  order: Order | null;
  storeSettings: StoreSettings | null;
  onClose: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Menunggu Pembayaran',
  WAITING_VERIFICATION: 'Menunggu Verifikasi Admin',
  PROCESSING: 'Sedang Diproses / Dikemas',
  SHIPPED: 'Dalam Pengiriman',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

export function InvoiceModal({
  order,
  storeSettings,
  onClose,
}: InvoiceModalProps) {
  if (!order) return null;

  const storeName = storeSettings?.store_name || 'Batam Seken Furniture';
  const storeAddress =
    storeSettings?.store_address ||
    'Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci, Kabupaten Pelalawan, Riau 28654';
  const storePhone = storeSettings?.store_phone || '0812-7000-8899';

  const formattedDate = new Date(order.created_at).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2.5 sm:p-4 print:static print:bg-white print:p-0">
      <div
        id="printable-invoice"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl print:static print:max-h-none print:w-full print:max-w-full print:overflow-visible print:rounded-none print:shadow-none"
      >
        {/* Top Action Bar (Hidden when printing) */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4 print:hidden">
          <h2 className="text-base font-bold text-slate-900">
            Faktur Pembelian
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Printer className="h-4 w-4" />
              Cetak Faktur
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal faktur"
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="space-y-5 p-4 sm:space-y-6 sm:p-8 print:p-4">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white print:border print:border-emerald-700 print:text-emerald-700">
                <Armchair className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {storeName}
                </h3>
                <p className="text-xs text-slate-500">{storeAddress}</p>
                <p className="text-xs text-slate-500">Telp/WA: {storePhone}</p>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Nomor Faktur
              </p>
              <p className="text-lg font-extrabold text-emerald-700">
                {order.invoice_no}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">{formattedDate}</p>
              <span className="mt-2 inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                {STATUS_LABELS[order.status] ?? order.status}
              </span>
            </div>
          </div>

          {/* Buyer & Delivery Info */}
          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Penerima
              </p>
              <p className="mt-1 font-bold text-slate-900">
                {order.recipient_name}
              </p>
              <p className="text-xs text-slate-600">{order.recipient_phone}</p>
              <p className="mt-1 text-xs text-slate-600">
                {order.shipping_address}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pengiriman &amp; Pembayaran
              </p>
              <p className="mt-1 text-xs text-slate-700">
                <span className="font-semibold">Pengiriman:</span>{' '}
                {order.shipping_method}
              </p>
              <p className="mt-1 text-xs text-slate-700">
                <span className="font-semibold">Pembayaran:</span>{' '}
                {order.payment_method === 'QRIS'
                  ? 'QRIS'
                  : 'Transfer Bank'}
              </p>
              {order.notes && (
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-semibold">Catatan:</span> {order.notes}
                </p>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[440px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Produk</th>
                  <th className="px-3 py-2.5 text-center font-semibold">Qty</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Harga
                  </th>
                  <th className="py-2.5 pl-3 text-right font-semibold">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(order.order_items ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900">
                        {item.product_name_snapshot}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.variant_snapshot}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center text-slate-700">
                      {item.qty}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {formatRupiah(item.price)}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-slate-900">
                      {formatRupiah(item.price * item.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Ongkos Kirim</span>
              <span className="font-semibold text-emerald-700">Gratis</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-base font-extrabold text-slate-900">
              <span>Total Pembayaran</span>
              <span className="text-xl text-emerald-700">
                {formatRupiah(order.total_amount)}
              </span>
            </div>
          </div>

          <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
            Terima kasih telah berbelanja furniture baru &amp; berkualitas di
            Batam Seken.
          </p>
        </div>
      </div>
    </div>
  );
}

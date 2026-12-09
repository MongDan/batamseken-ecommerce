import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatRupiah } from '../lib/format';
import { supabase } from '../lib/supabase';
import type { Order, StoreSettings } from '../types/database';

interface PaymentGatewayModalProps {
  order: Order | null;
  storeSettings: StoreSettings | null;
  onSuccess: () => void | Promise<void>;
  onClose: () => void;
}

const INITIAL_COUNTDOWN_SECONDS = 15 * 60;

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function generateVirtualAccount(order: Order): string {
  const phoneDigits = order.recipient_phone.replace(/\D/g, '');
  if (phoneDigits.length >= 8) {
    return `8801${phoneDigits.slice(-10)}`;
  }
  const invoiceDigits = order.invoice_no.replace(/\D/g, '');
  return `8801${(invoiceDigits || '20260001').padEnd(10, '7').slice(0, 10)}`;
}

function SimulatedQrSvg() {
  const modules: Array<[number, number]> = [
    [5, 1], [6, 1], [5, 2], [7, 2], [5, 4], [6, 4], [7, 4],
    [1, 5], [3, 5], [5, 5], [7, 5], [9, 5], [11, 5],
    [2, 6], [4, 6], [6, 6], [8, 6], [10, 6],
    [1, 7], [4, 7], [5, 7], [9, 7], [11, 7],
    [5, 8], [7, 8], [8, 8], [10, 8], [11, 8],
    [5, 9], [6, 9], [8, 9], [9, 9],
    [5, 10], [7, 10], [10, 10], [11, 10],
    [5, 11], [6, 11], [8, 11], [9, 11], [11, 11],
  ];

  return (
    <svg
      viewBox="0 0 130 130"
      className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2.5"
      aria-label="QRIS Simulasi Batam Seken Pay"
    >
      <rect width="130" height="130" fill="#ffffff" />
      {/* Top-left finder */}
      <rect x="5" y="5" width="35" height="35" fill="#0f172a" rx="3" />
      <rect x="10" y="10" width="25" height="25" fill="#ffffff" rx="2" />
      <rect x="15" y="15" width="15" height="15" fill="#047857" rx="1.5" />
      {/* Top-right finder */}
      <rect x="90" y="5" width="35" height="35" fill="#0f172a" rx="3" />
      <rect x="95" y="10" width="25" height="25" fill="#ffffff" rx="2" />
      <rect x="100" y="15" width="15" height="15" fill="#047857" rx="1.5" />
      {/* Bottom-left finder */}
      <rect x="5" y="90" width="35" height="35" fill="#0f172a" rx="3" />
      <rect x="10" y="95" width="25" height="25" fill="#ffffff" rx="2" />
      <rect x="15" y="100" width="15" height="15" fill="#047857" rx="1.5" />
      {/* Data modules */}
      {modules.map(([col, row]) => (
        <rect
          key={`${col}-${row}`}
          x={5 + col * 10}
          y={5 + row * 10}
          width="8"
          height="8"
          rx="1.5"
          fill="#0f172a"
        />
      ))}
    </svg>
  );
}

export function PaymentGatewayModal({
  order,
  storeSettings,
  onSuccess,
  onClose,
}: PaymentGatewayModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_COUNTDOWN_SECONDS);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!order) return;
    setSecondsLeft(INITIAL_COUNTDOWN_SECONDS);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [order?.id]);

  const virtualAccount = useMemo(
    () => (order ? generateVirtualAccount(order) : ''),
    [order]
  );

  if (!order) return null;

  const bankName = storeSettings?.bank_name || 'Bank Mandiri';
  const accountHolder = storeSettings?.bank_account_holder || 'Batam Seken';

  const handleCopyVa = async () => {
    try {
      await navigator.clipboard.writeText(virtualAccount);
      toast.success('Nomor Virtual Account disalin.');
    } catch {
      toast.error('Gagal menyalin nomor Virtual Account.');
    }
  };

  const handleCompletePayment = async () => {
    setSubmitting(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 650));

      const { error } = await supabase
        .from('orders')
        .update({
          status: 'PROCESSING',
          payment_proof_url: 'SIMULATED_GATEWAY_PAID',
        })
        .eq('id', order.id);

      if (error) {
        throw new Error(error.message);
      }

      toast.success(
        `Pembayaran ${order.invoice_no} terverifikasi otomatis! Pesanan Anda sedang diproses.`
      );
      await onSuccess();
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memproses pembayaran.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
        {/* Gateway Top Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 px-4 py-4 text-white sm:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                <ShieldCheck className="h-4 w-4 text-amber-300" />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-tight">
                  Batam Seken Pay
                </p>
                <p className="text-[11px] text-emerald-100">
                  Pembayaran Otomatis &amp; Instan
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Tutup kasir pembayaran"
              className="rounded-lg p-1.5 text-emerald-100 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t border-white/15 pt-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-emerald-100">
                Total Tagihan
              </p>
              <p className="text-xl font-extrabold sm:text-2xl">
                {formatRupiah(order.total_amount)}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[11px] text-emerald-100">{order.invoice_no}</p>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                <Clock className="h-3 w-3" />
                {formatCountdown(secondsLeft)}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Method Body */}
        <div className="space-y-5 p-4 sm:p-6">
          {order.payment_method === 'QRIS' ? (
            <div className="space-y-3 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                <QrCode className="h-3.5 w-3.5" />
                QRIS • Scan &amp; Bayar Otomatis
              </div>

              <div className="flex justify-center">
                {storeSettings?.qris_image_url ? (
                  <img
                    src={storeSettings.qris_image_url}
                    alt="QRIS Batam Seken Pay"
                    className="h-48 w-48 rounded-xl border border-slate-200 bg-white object-contain p-2 shadow-sm"
                  />
                ) : (
                  <SimulatedQrSvg />
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                Pindai kode QRIS di atas melalui aplikasi e-wallet atau mobile
                banking Anda. Status pesanan akan terverifikasi otomatis setelah
                pembayaran diselesaikan.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <Building2 className="h-3.5 w-3.5" />
                  Virtual Account
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {bankName}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Nomor Virtual Account ({bankName})
                </p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="break-all font-mono text-base font-extrabold tracking-wide text-slate-900 sm:text-lg">
                    {virtualAccount}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyVa()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 shadow-sm hover:bg-emerald-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin Nomor VA
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Penerima:{' '}
                  <span className="font-semibold text-slate-700">
                    {accountHolder}
                  </span>
                </p>
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                Transfer tepat sesuai nominal tagihan ke nomor Virtual Account di
                atas. Verifikasi berjalan otomatis secara real-time.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCompletePayment()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi Pembayaran...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Selesaikan Pembayaran (Simulasi)
                </>
              )}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Bayar Nanti
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

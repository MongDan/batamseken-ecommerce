import { Clock, Loader2, LogOut } from 'lucide-react';

interface IdleWarningModalProps {
  isOpen: boolean;
  remainingSeconds: number;
  loading?: boolean;
  onStayLoggedIn: () => void;
  onLogoutNow: () => void | Promise<void>;
}

export function IdleWarningModal({
  isOpen,
  remainingSeconds,
  loading = false,
  onStayLoggedIn,
  onLogoutNow,
}: IdleWarningModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[2px] sm:p-4 print:hidden"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="idle-warning-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <Clock className="h-6 w-6 animate-pulse" />
          </div>

          <div className="min-w-0 flex-1">
            <h3
              id="idle-warning-title"
              className="text-base font-extrabold text-slate-900"
            >
              Sesi Akan Berakhir Otomatis
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Tidak ada aktivitas terdeteksi. Demi keamanan akun, Anda akan
              keluar otomatis dalam{' '}
              <span className="inline-flex min-w-[24px] items-center justify-center rounded-md bg-amber-100 px-1.5 py-0.5 font-extrabold text-amber-800">
                {remainingSeconds}
              </span>{' '}
              detik.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onLogoutNow()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Logout Sekarang
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onStayLoggedIn}
            className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:py-2"
          >
            Lanjutkan Sesi
          </button>
        </div>
      </div>
    </div>
  );
}

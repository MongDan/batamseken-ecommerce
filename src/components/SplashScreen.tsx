import { useEffect, useState } from 'react';
import { Armchair, Sparkles } from 'lucide-react';

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 1750);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, 2300);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setExiting(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 350);
  };

  return (
    <div
      onClick={handleDismiss}
      role="status"
      aria-label="Memuat Batam Seken"
      className={`fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-800 px-6 text-white transition-all duration-500 ease-in-out print:hidden ${
        exiting
          ? 'pointer-events-none scale-[1.03] opacity-0'
          : 'scale-100 opacity-100'
      }`}
    >
      {/* Decorative ambient glows */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl sm:h-96 sm:w-96" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl sm:h-96 sm:w-96" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08)_0%,transparent_65%)]" />

      {/* Center Content */}
      <div className="relative z-10 flex max-w-md flex-col items-center text-center">
        {/* Animated Logo Icon */}
        <div className="animate-splash-icon relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/25 bg-white/15 shadow-2xl shadow-emerald-950/50 backdrop-blur-md sm:h-24 sm:w-24">
          <Armchair className="h-10 w-10 text-white sm:h-12 sm:w-12" />
          <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-emerald-950 shadow-md">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Brand Wordmark */}
        <h1 className="animate-splash-title text-4xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-5xl md:text-6xl">
          Batam <span className="text-amber-300">Seken</span>
        </h1>

        {/* Subtitle */}
        <p className="animate-splash-sub mt-3 text-xs font-medium tracking-wide text-emerald-100/90 sm:text-sm">
          Furniture Baru &amp; Berkualitas &bull; Pangkalan Kerinci
        </p>

        {/* Progress Bar */}
        <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-white/20 sm:w-56">
          <div className="animate-splash-progress h-full w-full rounded-full bg-gradient-to-r from-amber-300 via-white to-emerald-200" />
        </div>
      </div>
    </div>
  );
}

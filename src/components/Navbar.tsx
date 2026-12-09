import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Armchair,
  ChevronDown,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export function Navbar() {
  const { user, session, profile, loading, isAdmin, signOut } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') ?? '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const activeUser = user ?? session?.user ?? null;

  useEffect(() => {
    setSearchTerm(searchParams.get('q') ?? '');
  }, [searchParams]);

  useEffect(() => {
    setMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    if (location.pathname === '/') {
      const next = new URLSearchParams(searchParams);
      if (value.trim()) {
        next.set('q', value);
      } else {
        next.delete('q');
      }
      setSearchParams(next, { replace: true });
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    if (location.pathname !== '/') {
      navigate(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : '/');
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    setMenuOpen(false);
    await signOut();
    toast.success('Anda telah keluar dari akun.');
    navigate('/');
  };

  const displayName =
    profile?.full_name || activeUser?.email?.split('@')[0] || 'Akun Saya';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
          {/* Logo */}
          <Link
            to="/"
            className="flex min-w-0 shrink-0 items-center gap-2 text-slate-900 sm:gap-2.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Armchair className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                Batam<span className="text-emerald-700">Seken</span>
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Furniture Baru &amp; Berkualitas
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden max-w-xl flex-1 md:block"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari kasur, lemari jati, sofa, meja kerja..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>
          </form>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Link
              to="/"
              aria-label="Beranda"
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold transition sm:h-10 sm:px-3 ${
                location.pathname === '/'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-700 hover:bg-emerald-50/50 hover:text-emerald-700'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Beranda</span>
            </Link>

            {activeUser && isAdmin && (
              <Link
                to="/admin"
                aria-label="Dashboard Admin"
                className="flex h-9 items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100 md:hidden"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Admin</span>
              </Link>
            )}

            {!(activeUser && isAdmin) && (
              <Link
                to="/keranjang"
                aria-label="Keranjang Belanja"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-700 hover:text-emerald-700 sm:h-10 sm:w-10"
              >
                <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
                {totalItems > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[11px] font-bold text-white shadow-sm">
                    {totalItems > 99 ? '99+' : totalItems}
                  </span>
                )}
              </Link>
            )}

            {/* Desktop Auth / Profile */}
            <div className="hidden items-center gap-2 md:flex">
              {activeUser ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard Admin
                    </Link>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setProfileMenuOpen((prev) => !prev)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                    >
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <span className="max-w-[140px] truncate">{displayName}</span>
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </button>

                    {profileMenuOpen && (
                      <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        <div className="border-b border-slate-100 px-3 py-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {displayName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {activeUser.email}
                          </p>
                        </div>
                        <Link
                          to="/"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                            location.pathname === '/'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-emerald-700'
                          }`}
                        >
                          <Home className="h-4 w-4" />
                          Beranda
                        </Link>
                        {!isAdmin && (
                          <Link
                            to="/pesanan-saya"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-emerald-700"
                          >
                            <Package className="h-4 w-4" />
                            Pesanan Saya
                          </Link>
                        )}
                        {isAdmin && (
                          <Link
                            to="/admin"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50"
                          >
                            <LayoutDashboard className="h-4 w-4" />
                            Dashboard Admin
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleSignOut()}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Keluar
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : loading ? (
                <div className="h-10 w-36 animate-pulse rounded-xl bg-slate-100" />
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-700"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                  >
                    Daftar
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 sm:h-10 sm:w-10 md:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearchSubmit} className="pb-3 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari furniture modern &amp; berkualitas..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
          </div>
        </form>
      </div>

      {/* Mobile Menu Drawer */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          {activeUser ? (
            <div className="space-y-2">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-sm font-semibold text-slate-900">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500">{activeUser.email}</p>
              </div>
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  location.pathname === '/'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Home className="h-4 w-4 text-emerald-700" />
                Beranda
              </Link>
              {!isAdmin && (
                <Link
                  to="/pesanan-saya"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Package className="h-4 w-4 text-emerald-700" />
                  Pesanan Saya
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-700"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard Admin
                </Link>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  location.pathname === '/'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Home className="h-4 w-4 text-emerald-700" />
                Beranda
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl border border-slate-200 py-2.5 text-center text-sm font-semibold text-slate-700"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Daftar
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

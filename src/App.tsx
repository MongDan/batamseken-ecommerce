import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { MyOrders } from './pages/MyOrders';
import { ProductDetail } from './pages/ProductDetail';
import { Register } from './pages/Register';
import { AdminDashboard } from './pages/admin/AdminDashboard';

function RoutePlaceholder({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">
          Halaman ini akan dilengkapi pada tahap pengembangan berikutnya.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Kembali ke Katalog
        </Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <SplashScreen />
          <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
            <div className="print:hidden">
              <Navbar />
            </div>
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/produk/:id" element={<ProductDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route
                  path="/keranjang"
                  element={
                    <ProtectedRoute customerOnly>
                      <Cart />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute customerOnly>
                      <Checkout />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/pesanan-saya"
                  element={
                    <ProtectedRoute customerOnly>
                      <MyOrders />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="*"
                  element={<RoutePlaceholder title="Halaman Tidak Ditemukan" />}
                />
              </Routes>
            </main>
            <div className="print:hidden">
              <Footer />
            </div>
          </div>
          <Toaster position="top-right" richColors />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

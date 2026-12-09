import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Boxes,
  CreditCard,
  Edit3,
  FileText,
  ImageOff,
  LayoutDashboard,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmModal } from '../../components/ConfirmModal';
import { InvoiceModal } from '../../components/InvoiceModal';
import { uploadToCloudinary } from '../../lib/cloudinary';
import { formatRupiah } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type {
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from '../../types/database';

type AdminTab = 'overview' | 'products' | 'orders' | 'settings';

const CATEGORIES = [
  'Kasur',
  'Lemari',
  'Meja & Kursi',
  'Sofa',
  'Elektronik',
] as const;

const REVENUE_STATUSES: OrderStatus[] = ['PROCESSING', 'SHIPPED', 'COMPLETED'];

const STATUS_META: Record<OrderStatus, { label: string; badgeClass: string }> =
{
  PENDING_PAYMENT: {
    label: 'Menunggu Pembayaran',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  WAITING_VERIFICATION: {
    label: 'Perlu Verifikasi',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  },
  PROCESSING: {
    label: 'Diproses / Dikemas',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
  SHIPPED: {
    label: 'Dalam Pengiriman',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  COMPLETED: {
    label: 'Selesai',
    badgeClass: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
};

type SizeUnit = 'cm' | 'm';

interface VariantFormRow {
  localKey: string;
  id?: string;
  width: string;
  height: string;
  unit: SizeUnit;
  color: string;
  material: string;
  price: string;
  stock: string;
  image_url: string;
}

interface ProductFormState {
  id: string | null;
  name: string;
  category: string;
  condition_note: string;
  description: string;
  is_active: boolean;
  variants: VariantFormRow[];
  removedVariantIds: string[];
}

function parseVariantSize(size: string | null | undefined): {
  width: string;
  height: string;
  unit: SizeUnit;
} {
  const raw = (size ?? '').trim();
  if (!raw) return { width: '', height: '', unit: 'cm' };

  const unit: SizeUnit = /\bm\b/i.test(raw) && !/\bcm\b/i.test(raw) ? 'm' : 'cm';
  const withoutUnit = raw.replace(/\b(cm|m)\b/gi, '').trim();
  const parts = withoutUnit
    .split(/\s*[x×]\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return { width: parts[0], height: parts[1], unit };
  }
  if (parts.length === 1) {
    return { width: parts[0], height: '', unit };
  }
  return { width: '', height: '', unit: 'cm' };
}

function formatVariantSize(
  width: string,
  height: string,
  unit: SizeUnit
): string | null {
  const w = width.trim();
  const h = height.trim();
  if (!w && !h) return null;
  if (w && h) return `${w} x ${h} ${unit}`;
  return `${w || h} ${unit}`;
}

function formatThousands(value: string | number): string {
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseNumericPrice(formattedValue: string): number {
  const digits = formattedValue.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function createEmptyVariant(): VariantFormRow {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    width: '',
    height: '',
    unit: 'cm',
    color: '',
    material: '',
    price: '',
    stock: '1',
    image_url: '',
  };
}

function createEmptyProductForm(): ProductFormState {
  return {
    id: null,
    name: '',
    category: 'Kasur',
    condition_note: '',
    description: '',
    is_active: true,
    variants: [createEmptyVariant()],
    removedVariantIds: [],
  };
}

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(
    null
  );

  // Product modal & CRUD state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState<ProductFormState>(
    createEmptyProductForm()
  );
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingVariantKey, setUploadingVariantKey] = useState<string | null>(
    null
  );
  const [deletingProductId, setDeletingProductId] = useState<string | null>(
    null
  );

  // Order management state
  const [orderFilter, setOrderFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'delete_product'; product: Product }
    | { type: 'cancel_order'; order: Order }
    | null
  >(null);

  // Store settings form state
  const [settingsForm, setSettingsForm] = useState({
    store_name: '',
    store_phone: '',
    store_address: '',
    bank_name: '',
    bank_account_number: '',
    bank_account_holder: '',
    qris_image_url: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    const [productsRes, ordersRes, settingsRes] = await Promise.all([
      supabase
        .from('products')
        .select('*, product_variants(*)')
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false }),
      supabase.from('store_settings').select('*').limit(1).maybeSingle(),
    ]);

    if (productsRes.error) {
      toast.error(`Gagal memuat produk: ${productsRes.error.message}`);
    } else {
      setProducts((productsRes.data as Product[]) ?? []);
    }

    if (ordersRes.error) {
      toast.error(`Gagal memuat pesanan: ${ordersRes.error.message}`);
    } else {
      setOrders((ordersRes.data as Order[]) ?? []);
    }

    if (!settingsRes.error && settingsRes.data) {
      const settings = settingsRes.data as StoreSettings;
      setStoreSettings(settings);
      setSettingsForm({
        store_name: settings.store_name ?? '',
        store_phone: settings.store_phone ?? '',
        store_address: settings.store_address ?? '',
        bank_name: settings.bank_name ?? '',
        bank_account_number: settings.bank_account_number ?? '',
        bank_account_holder: settings.bank_account_holder ?? '',
        qris_image_url: settings.qris_image_url ?? '',
      });
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchDashboardData();
  }, [fetchDashboardData]);

  // Overview stats
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((order) => REVENUE_STATUSES.includes(order.status))
        .reduce((sum, order) => sum + Number(order.total_amount || 0), 0),
    [orders]
  );

  const ordersToShip = useMemo(
    () => orders.filter((order) => order.status === 'PROCESSING'),
    [orders]
  );

  const activeProductsCount = useMemo(
    () => products.filter((product) => product.is_active !== false).length,
    [products]
  );

  const totalStockUnits = useMemo(
    () =>
      products.reduce(
        (sum, product) =>
          sum +
          (product.product_variants ?? []).reduce(
            (vSum, variant) => vSum + variant.stock,
            0
          ),
        0
      ),
    [products]
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'ALL') return orders;
    return orders.filter((order) => order.status === orderFilter);
  }, [orders, orderFilter]);

  // Product modal handlers
  const openCreateProductModal = () => {
    setProductForm(createEmptyProductForm());
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    const existingVariants = (product.product_variants ?? []).map((v) => {
      const parsedSize = parseVariantSize(v.size);
      return {
        localKey: v.id,
        id: v.id,
        width: parsedSize.width,
        height: parsedSize.height,
        unit: parsedSize.unit,
        color: v.color ?? '',
        material: v.material ?? '',
        price: formatThousands(v.price),
        stock: String(v.stock),
        image_url: v.image_url ?? '',
      };
    });

    setProductForm({
      id: product.id,
      name: product.name,
      category: product.category || 'Kasur',
      condition_note: product.condition_note ?? '',
      description: product.description ?? '',
      is_active: product.is_active !== false,
      variants:
        existingVariants.length > 0 ? existingVariants : [createEmptyVariant()],
      removedVariantIds: [],
    });
    setProductModalOpen(true);
  };

  const handleVariantFieldChange = (
    localKey: string,
    field: keyof Omit<VariantFormRow, 'localKey' | 'id'>,
    value: string
  ) => {
    setProductForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant) =>
        variant.localKey === localKey ? { ...variant, [field]: value } : variant
      ),
    }));
  };

  const handleAddVariantRow = () => {
    setProductForm((prev) => ({
      ...prev,
      variants: [...prev.variants, createEmptyVariant()],
    }));
  };

  const handleRemoveVariantRow = (localKey: string) => {
    setProductForm((prev) => {
      if (prev.variants.length <= 1) return prev;
      const target = prev.variants.find((v) => v.localKey === localKey);
      return {
        ...prev,
        variants: prev.variants.filter((v) => v.localKey !== localKey),
        removedVariantIds: target?.id
          ? [...prev.removedVariantIds, target.id]
          : prev.removedVariantIds,
      };
    });
  };

  const handleUploadVariantImage = async (
    localKey: string,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Mohon unggah file gambar yang valid.');
      return;
    }

    setUploadingVariantKey(localKey);
    try {
      const imageUrl = await uploadToCloudinary(file);
      handleVariantFieldChange(localKey, 'image_url', imageUrl);
      toast.success('Foto varian berhasil diunggah.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal mengunggah foto varian.';
      toast.error(message);
    } finally {
      setUploadingVariantKey(null);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();

    if (!productForm.name.trim()) {
      toast.error('Nama produk wajib diisi.');
      return;
    }

    if (productForm.variants.length === 0) {
      toast.error('Minimal harus memiliki 1 varian produk.');
      return;
    }

    for (const variant of productForm.variants) {
      const parsedPrice = parseNumericPrice(variant.price);
      const parsedStock = Number(variant.stock);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        toast.error('Setiap varian harus memiliki harga lebih dari 0.');
        return;
      }
      if (!Number.isFinite(parsedStock) || parsedStock < 0) {
        toast.error('Stok varian tidak boleh negatif.');
        return;
      }
    }

    setSavingProduct(true);
    try {
      let targetProductId = productForm.id;

      const productPayload = {
        name: productForm.name.trim(),
        category: productForm.category,
        condition_note: productForm.condition_note.trim() || null,
        description: productForm.description.trim() || null,
        is_active: productForm.is_active,
      };

      if (targetProductId) {
        const { error } = await supabase
          .from('products')
          .update(productPayload)
          .eq('id', targetProductId);

        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert(productPayload)
          .select('id')
          .single();

        if (error || !data) {
          throw new Error(error?.message || 'Gagal menambah produk.');
        }
        targetProductId = data.id;
      }

      if (productForm.removedVariantIds.length > 0) {
        const { error: deleteErr } = await supabase
          .from('product_variants')
          .delete()
          .in('id', productForm.removedVariantIds);

        if (deleteErr) {
          throw new Error(
            `Sebagian varian tidak dapat dihapus karena sudah terkait pesanan: ${deleteErr.message}`
          );
        }
      }

      for (const [idx, variant] of productForm.variants.entries()) {
        const parsedPrice = parseNumericPrice(variant.price);
        const variantPayload = {
          product_id: targetProductId,
          size: formatVariantSize(variant.width, variant.height, variant.unit),
          color: variant.color.trim() || null,
          material: variant.material.trim() || null,
          price: Math.round(parsedPrice),
          stock: Math.round(Number(variant.stock)),
          image_url: variant.image_url.trim() || null,
        };

        if (variant.id) {
          const { error: updateErr } = await supabase
            .from('product_variants')
            .update(variantPayload)
            .eq('id', variant.id);
          if (updateErr) throw new Error(updateErr.message);
        } else {
          const generatedSku = `BSK-${Date.now().toString(36).toUpperCase()}-${idx + 1}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
          const { error: insertErr } = await supabase
            .from('product_variants')
            .insert({ ...variantPayload, sku: generatedSku });
          if (insertErr) throw new Error(insertErr.message);
        }
      }

      toast.success(
        productForm.id
          ? 'Produk dan varian berhasil diperbarui.'
          : 'Produk baru berhasil ditambahkan.'
      );
      setProductModalOpen(false);
      await fetchDashboardData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan produk.';
      toast.error(message);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setDeletingProductId(product.id);
    try {
      const variantIds = (product.product_variants ?? []).map((v) => v.id);
      if (variantIds.length > 0) {
        const { error: varErr } = await supabase
          .from('product_variants')
          .delete()
          .in('id', variantIds);
        if (varErr) {
          throw new Error(
            'Produk tidak bisa dihapus permanen karena sudah ada di riwayat pesanan. Gunakan Edit lalu nonaktifkan produk.'
          );
        }
      }

      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id);

      if (error) throw new Error(error.message);

      toast.success('Produk berhasil dihapus.');
      setConfirmAction(null);
      await fetchDashboardData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus produk.';
      toast.error(message);
    } finally {
      setDeletingProductId(null);
    }
  };

  // Order management handlers
  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: OrderStatus,
    successMessage: string
  ) => {
    setBusyOrderId(orderId);
    const { error } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', orderId);

    setBusyOrderId(null);

    if (error) {
      toast.error(`Gagal memperbarui pesanan: ${error.message}`);
      return;
    }

    toast.success(successMessage);
    await fetchDashboardData();
  };

  const handleCancelOrderAndRestoreStock = async (order: Order) => {
    setBusyOrderId(order.id);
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

      toast.success(
        `Pesanan ${order.invoice_no} dibatalkan dan stok dikembalikan.`
      );
      setConfirmAction(null);
      await fetchDashboardData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membatalkan pesanan.';
      toast.error(message);
    } finally {
      setBusyOrderId(null);
    }
  };

  // Store settings handlers
  const handleUploadQris = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Mohon pilih file gambar QRIS yang valid.');
      return;
    }

    setUploadingQris(true);
    try {
      const qrisUrl = await uploadToCloudinary(file);
      setSettingsForm((prev) => ({ ...prev, qris_image_url: qrisUrl }));
      toast.success(
        'Gambar QRIS diunggah ke Cloudinary. Klik Simpan Pengaturan untuk menyimpan.'
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal mengunggah gambar QRIS.';
      toast.error(message);
    } finally {
      setUploadingQris(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);

    try {
      const payload = {
        store_name: settingsForm.store_name.trim(),
        store_phone: settingsForm.store_phone.trim(),
        store_address: settingsForm.store_address.trim(),
        bank_name: settingsForm.bank_name.trim(),
        bank_account_number: settingsForm.bank_account_number.trim(),
        bank_account_holder: settingsForm.bank_account_holder.trim(),
        qris_image_url: settingsForm.qris_image_url.trim() || null,
      };

      if (storeSettings?.id) {
        const { error } = await supabase
          .from('store_settings')
          .update(payload)
          .eq('id', storeSettings.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('store_settings').insert(payload);
        if (error) throw new Error(error.message);
      }

      toast.success('Pengaturan toko berhasil disimpan.');
      await fetchDashboardData();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan toko.';
      toast.error(message);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
            <LayoutDashboard className="h-3.5 w-3.5" />
            Panel Admin Batam Seken
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Dashboard Admin
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void fetchDashboardData()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-emerald-700 hover:text-emerald-700"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Segarkan Data
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto border-b border-slate-200 px-4 pb-3 sm:mx-0 sm:px-0">
        {[
          { id: 'overview' as const, label: 'Ringkasan', icon: LayoutDashboard },
          { id: 'products' as const, label: 'Kelola Produk', icon: Boxes },
          {
            id: 'orders' as const,
            label: 'Kelola Pesanan',
            icon: ShoppingBag,
            badge: ordersToShip.length,
          },
          { id: 'settings' as const, label: 'Pengaturan Toko', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${active
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-emerald-700'
                }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${active
                    ? 'bg-white text-emerald-700'
                    : 'bg-amber-500 text-white'
                    }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && products.length === 0 && orders.length === 0 ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
          <Loader2 className="mr-2 h-6 w-6 animate-spin text-emerald-700" />
          <span className="text-sm font-semibold text-slate-500">
            Memuat data dashboard admin...
          </span>
        </div>
      ) : (
        <>
          {/* TAB 1: RINGKASAN */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Total Omzet
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <CreditCard className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-emerald-700">
                    {formatRupiah(totalRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Dari pesanan diproses, dikirim &amp; selesai
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Perlu Dikirim
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <Truck className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {ordersToShip.length} Pesanan
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('PROCESSING');
                      setActiveTab('orders');
                    }}
                    className="mt-1 text-xs font-semibold text-amber-700 hover:underline"
                  >
                    Lihat pesanan perlu dikirim &rarr;
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Produk Aktif
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                      <Boxes className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {activeProductsCount} Produk
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Total {totalStockUnits} unit stok tersedia
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Total Pesanan
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <Package className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {orders.length} Transaksi
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Seluruh riwayat pesanan masuk
                  </p>
                </div>
              </div>

              {/* Recent Orders Needing Action */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Pesanan Lunas Siap Dikirim
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Kelola Semua Pesanan
                  </button>
                </div>

                {ordersToShip.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                    Tidak ada pesanan yang perlu dikirim saat ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {ordersToShip.slice(0, 5).map((order) => (
                      <div
                        key={order.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {order.invoice_no} &bull; {order.recipient_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {order.payment_method} &bull;{' '}
                            {formatRupiah(order.total_amount)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOrderFilter('PROCESSING');
                            setActiveTab('orders');
                          }}
                          className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                        >
                          Proses Pengiriman
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: KELOLA PRODUK */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Daftar Produk &amp; Multi-Varian
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tambah, edit, atau hapus produk beserta varian ukuran, warna,
                    dan foto Cloudinary.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Produk
                </button>
              </div>

              {products.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                  <Boxes className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                  <p className="font-bold text-slate-900">
                    Belum Ada Produk di Katalog
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Klik tombol &ldquo;Tambah Produk&rdquo; untuk mulai
                    menambahkan furniture.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile & Small Tablet Cards */}
                  <div className="space-y-3 md:hidden">
                    {products.map((product) => {
                      const variants = product.product_variants ?? [];
                      const thumb =
                        variants.find((v) => Boolean(v.image_url))?.image_url ??
                        null;
                      const totalStock = variants.reduce(
                        (sum, v) => sum + v.stock,
                        0
                      );
                      const minPrice =
                        variants.length > 0
                          ? Math.min(...variants.map((v) => v.price))
                          : 0;

                      return (
                        <div
                          key={product.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div className="flex items-start gap-3">
                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                  <ImageOff className="h-5 w-5" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-2 text-sm font-bold text-slate-900">
                                  {product.name}
                                </p>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                    product.is_active !== false
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {product.is_active !== false
                                    ? 'Aktif'
                                    : 'Nonaktif'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {product.category} &bull; {variants.length}{' '}
                                varian
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-extrabold text-emerald-700">
                                  {minPrice > 0 ? formatRupiah(minPrice) : '-'}
                                </span>
                                <span className="font-semibold text-slate-700">
                                  Stok: {totalStock} unit
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(product)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-700"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={deletingProductId === product.id}
                              onClick={() =>
                                setConfirmAction({
                                  type: 'delete_product',
                                  product,
                                })
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {deletingProductId === product.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Hapus
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Produk</th>
                            <th className="px-4 py-3 font-semibold">Kategori</th>
                            <th className="px-4 py-3 font-semibold">Varian</th>
                            <th className="px-4 py-3 font-semibold">Harga</th>
                            <th className="px-4 py-3 font-semibold">Total Stok</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 text-right font-semibold">
                              Aksi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {products.map((product) => {
                            const variants = product.product_variants ?? [];
                            const thumb =
                              variants.find((v) => Boolean(v.image_url))
                                ?.image_url ?? null;
                            const totalStock = variants.reduce(
                              (sum, v) => sum + v.stock,
                              0
                            );
                            const minPrice =
                              variants.length > 0
                                ? Math.min(...variants.map((v) => v.price))
                                : 0;

                            return (
                              <tr key={product.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                                      {thumb ? (
                                        <img
                                          src={thumb}
                                          alt={product.name}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                                          <ImageOff className="h-4 w-4" />
                                        </div>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-bold text-slate-900">
                                        {product.name}
                                      </p>
                                      {product.condition_note && (
                                        <p className="text-xs text-amber-700">
                                          {product.condition_note}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {product.category}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {variants.length} varian
                                </td>
                                <td className="px-4 py-3 font-bold text-emerald-700">
                                  {minPrice > 0 ? formatRupiah(minPrice) : '-'}
                                </td>
                                <td className="px-4 py-3 font-semibold text-slate-800">
                                  {totalStock} unit
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${product.is_active !== false
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-500'
                                      }`}
                                  >
                                    {product.is_active !== false
                                      ? 'Aktif'
                                      : 'Nonaktif'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openEditProductModal(product)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-700"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingProductId === product.id}
                                      onClick={() =>
                                        setConfirmAction({
                                          type: 'delete_product',
                                          product,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                                    >
                                      {deletingProductId === product.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                      Hapus
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: KELOLA PESANAN */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
                {(
                  [
                    { value: 'ALL', label: 'Semua' },
                    { value: 'PROCESSING', label: 'Perlu Dikirim' },
                    { value: 'PENDING_PAYMENT', label: 'Belum Bayar' },
                    { value: 'SHIPPED', label: 'Dikirim' },
                    { value: 'COMPLETED', label: 'Selesai' },
                    { value: 'CANCELLED', label: 'Dibatalkan' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setOrderFilter(item.value)}
                    className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${orderFilter === item.value
                      ? 'bg-emerald-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:text-emerald-700'
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                  <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                  <p className="font-bold text-slate-900">
                    Tidak Ada Pesanan pada Filter Ini
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => {
                    const statusInfo = STATUS_META[order.status] ?? {
                      label: order.status,
                      badgeClass: 'bg-slate-100 text-slate-700',
                    };
                    const isBusy = busyOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                      >
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-extrabold text-slate-900">
                                {order.invoice_no}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusInfo.badgeClass}`}
                              >
                                {statusInfo.label}
                              </span>
                              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                {order.payment_method}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {new Date(order.created_at).toLocaleString(
                                'id-ID',
                                { dateStyle: 'medium', timeStyle: 'short' }
                              )}
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <span className="text-xs text-slate-500">
                              Total Tagihan
                            </span>
                            <p className="text-lg font-extrabold text-emerald-700">
                              {formatRupiah(order.total_amount)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <div className="space-y-1 text-xs text-slate-600">
                            <p className="font-bold text-slate-900">
                              Penerima: {order.recipient_name} (
                              {order.recipient_phone})
                            </p>
                            <p>{order.shipping_address}</p>
                            <p>
                              <span className="font-semibold">Pengiriman:</span>{' '}
                              {order.shipping_method}
                            </p>
                            {order.notes && (
                              <p>
                                <span className="font-semibold">Catatan:</span>{' '}
                                {order.notes}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5 text-xs">
                            <p className="font-bold text-slate-900">
                              Item Pesanan:
                            </p>
                            {(order.order_items ?? []).map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between gap-2 text-slate-700"
                              >
                                <span>
                                  {item.product_name_snapshot} (
                                  {item.variant_snapshot}) &times; {item.qty}
                                </span>
                                <span className="font-semibold">
                                  {formatRupiah(item.price * item.qty)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Actions Bar */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {REVENUE_STATUSES.includes(order.status) ? (
                              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Lunas (Batam Seken Pay)
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {order.status === 'PENDING_PAYMENT'
                                  ? 'Menunggu pembayaran via gateway'
                                  : 'Tidak dibayar'}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(order)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-700"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Faktur
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {order.status === 'PROCESSING' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUpdateOrderStatus(
                                    order.id,
                                    'SHIPPED',
                                    `Pesanan ${order.invoice_no} ditandai sedang dikirim.`
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                              >
                                <Truck className="h-3.5 w-3.5" />
                                Kirim Barang
                              </button>
                            )}

                            {order.status !== 'CANCELLED' &&
                              order.status !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setConfirmAction({
                                      type: 'cancel_order',
                                      order,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" />
                                  )}
                                  Batalkan Pesanan
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PENGATURAN TOKO */}
          {activeTab === 'settings' && (
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
            >
              <h2 className="text-lg font-extrabold text-slate-900">
                Pengaturan Profil Toko &amp; Pembayaran
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Informasi ini ditampilkan pada halaman Pesanan Saya dan Faktur
                pelanggan.
              </p>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nama Toko
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.store_name}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        store_name: e.target.value,
                      }))
                    }
                    placeholder="Batam Seken Furniture"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nomor WhatsApp / Telepon Toko
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.store_phone}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        store_phone: e.target.value,
                      }))
                    }
                    placeholder="0812-7000-8899"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Alamat Gudang / Toko
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={settingsForm.store_address}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        store_address: e.target.value,
                      }))
                    }
                    placeholder="Jl. Akasia, Pangkalan Kerinci Bar., Kec. Pangkalan Kerinci, Kabupaten Pelalawan, Riau 28654"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nama Bank
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.bank_name}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        bank_name: e.target.value,
                      }))
                    }
                    placeholder="BCA / Mandiri / BRI"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nomor Rekening Bank
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.bank_account_number}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        bank_account_number: e.target.value,
                      }))
                    }
                    placeholder="1234567890"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nama Pemilik Rekening
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.bank_account_holder}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        bank_account_holder: e.target.value,
                      }))
                    }
                    placeholder="Atas Nama Pemilik Rekening"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                {/* QRIS Upload */}
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Gambar QRIS Toko
                  </label>
                  <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                    <div className="h-36 w-36 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {settingsForm.qris_image_url ? (
                        <img
                          src={settingsForm.qris_image_url}
                          alt="QRIS Toko"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center text-xs text-slate-400">
                          <ImageOff className="mb-1 h-6 w-6" />
                          Belum ada QRIS
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 ${uploadingQris ? 'pointer-events-none opacity-60' : ''
                          }`}
                      >
                        {uploadingQris ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Mengunggah QRIS...
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4" />
                            Upload Gambar QRIS
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingQris}
                          onChange={(e) => void handleUploadQris(e)}
                          className="hidden"
                        />
                      </label>
                      <p className="text-xs text-slate-500">
                        Gambar QRIS akan diunggah ke Cloudinary lalu disimpan ke
                        pengaturan toko.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
                >
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Simpan Pengaturan
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* PRODUCT CREATE / EDIT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2.5 sm:p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                {productForm.id ? 'Edit Produk & Varian' : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveProduct(e)}
              className="space-y-5 p-4 sm:space-y-6 sm:p-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Nama Produk *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Lemari Pakaian Kayu Jati 3 Pintu"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Kategori *
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Catatan Kondisi / Garansi
                  </label>
                  <input
                    type="text"
                    value={productForm.condition_note}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        condition_note: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Baru 100%, Garansi 1 Tahun"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Deskripsi Produk
                  </label>
                  <textarea
                    rows={3}
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Jelaskan spesifikasi detail, keunggulan, atau kelengkapan furniture..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={productForm.is_active}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          is_active: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                    />
                    Tampilkan produk di katalog aktif
                  </label>
                </div>
              </div>

              {/* Variants Section */}
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Varian Produk ({productForm.variants.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddVariantRow}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-700 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Varian
                  </button>
                </div>

                <div className="space-y-4">
                  {productForm.variants.map((variant, index) => {
                    const isUploadingImg =
                      uploadingVariantKey === variant.localKey;
                    return (
                      <div
                        key={variant.localKey}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700">
                            Varian #{index + 1}
                          </span>
                          {productForm.variants.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveVariantRow(variant.localKey)
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus Varian
                            </button>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Ukuran (Lebar &times; Tinggi)
                            </label>
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:grid-cols-12">
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label="Lebar"
                                value={variant.width}
                                onChange={(e) =>
                                  handleVariantFieldChange(
                                    variant.localKey,
                                    'width',
                                    e.target.value
                                  )
                                }
                                placeholder="Lebar (160)"
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none sm:col-span-4"
                              />
                              <span className="text-center text-xs font-bold text-slate-400 sm:col-span-1">
                                &times;
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label="Tinggi"
                                value={variant.height}
                                onChange={(e) =>
                                  handleVariantFieldChange(
                                    variant.localKey,
                                    'height',
                                    e.target.value
                                  )
                                }
                                placeholder="Tinggi (200)"
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none sm:col-span-4"
                              />
                              <select
                                aria-label="Satuan ukuran"
                                value={variant.unit}
                                onChange={(e) =>
                                  handleVariantFieldChange(
                                    variant.localKey,
                                    'unit',
                                    e.target.value as SizeUnit
                                  )
                                }
                                className="col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-700 focus:outline-none sm:col-span-3"
                              >
                                <option value="cm">cm</option>
                                <option value="m">m</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Warna
                            </label>
                            <input
                              type="text"
                              value={variant.color}
                              onChange={(e) =>
                                handleVariantFieldChange(
                                  variant.localKey,
                                  'color',
                                  e.target.value
                                )
                              }
                              placeholder="Coklat Tua"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Bahan
                            </label>
                            <input
                              type="text"
                              value={variant.material}
                              onChange={(e) =>
                                handleVariantFieldChange(
                                  variant.localKey,
                                  'material',
                                  e.target.value
                                )
                              }
                              placeholder="Kayu Jati / Busa"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Harga (Rp) *
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              required
                              value={variant.price}
                              onChange={(e) =>
                                handleVariantFieldChange(
                                  variant.localKey,
                                  'price',
                                  formatThousands(e.target.value)
                                )
                              }
                              placeholder="1.500.000"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Stok *
                            </label>
                            <input
                              type="number"
                              min={0}
                              required
                              value={variant.stock}
                              onChange={(e) =>
                                handleVariantFieldChange(
                                  variant.localKey,
                                  'stock',
                                  e.target.value
                                )
                              }
                              placeholder="1"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Foto Varian (Cloudinary)
                            </label>
                            <div className="flex items-center gap-2">
                              {variant.image_url && (
                                <img
                                  src={variant.image_url}
                                  alt="Preview varian"
                                  className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                                />
                              )}
                              <label
                                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 ${isUploadingImg
                                  ? 'pointer-events-none opacity-60'
                                  : ''
                                  }`}
                              >
                                {isUploadingImg ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Uploading...
                                  </>
                                ) : (
                                  <>
                                    <Upload className="h-3.5 w-3.5" />
                                    {variant.image_url
                                      ? 'Ganti Foto'
                                      : 'Upload Foto'}
                                  </>
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={isUploadingImg}
                                  onChange={(e) =>
                                    void handleUploadVariantImage(
                                      variant.localKey,
                                      e
                                    )
                                  }
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto sm:py-2"
                >
                  {savingProduct ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Simpan Produk
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoiceModal
        order={invoiceOrder}
        storeSettings={storeSettings}
        onClose={() => setInvoiceOrder(null)}
      />

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        variant="danger"
        title={
          confirmAction?.type === 'delete_product'
            ? 'Hapus Produk?'
            : 'Batalkan Pesanan?'
        }
        message={
          confirmAction?.type === 'delete_product'
            ? `Yakin ingin menghapus produk "${confirmAction.product.name}" beserta seluruh variannya?`
            : `Batalkan pesanan ${
                confirmAction?.type === 'cancel_order'
                  ? confirmAction.order.invoice_no
                  : ''
              }? Stok varian produk akan dikembalikan otomatis.`
        }
        confirmLabel={
          confirmAction?.type === 'delete_product'
            ? 'Ya, Hapus'
            : 'Ya, Batalkan'
        }
        loading={Boolean(
          (confirmAction?.type === 'delete_product' &&
            deletingProductId === confirmAction.product.id) ||
            (confirmAction?.type === 'cancel_order' &&
              busyOrderId === confirmAction.order.id)
        )}
        onConfirm={async () => {
          if (confirmAction?.type === 'delete_product') {
            await handleDeleteProduct(confirmAction.product);
          } else if (confirmAction?.type === 'cancel_order') {
            await handleCancelOrderAndRestoreStock(confirmAction.order);
          }
        }}
        onCancel={() => {
          if (!deletingProductId && !busyOrderId) {
            setConfirmAction(null);
          }
        }}
      />
    </div>
  );
}

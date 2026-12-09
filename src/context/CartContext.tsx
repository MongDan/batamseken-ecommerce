import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import type { CartItem } from '../types/database';
import { useAuth } from './AuthContext';

interface AddToCartResult {
  ok: boolean;
  requiresAuth?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  loading: boolean;
  fetchCart: () => Promise<void>;
  addToCart: (
    variantId: string,
    qty: number,
    availableStock: number
  ) => Promise<AddToCartResult>;
  updateQty: (
    cartItemId: string,
    qty: number,
    availableStock: number
  ) => Promise<boolean>;
  removeFromCart: (cartItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from('cart_items')
      .select('id, user_id, variant_id, qty, product_variants(*, products(*))')
      .eq('user_id', user.id)
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching cart:', error.message);
      setLoading(false);
      return;
    }

    setItems((data as unknown as CartItem[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void fetchCart();
  }, [fetchCart]);

  const addToCart = useCallback(
    async (
      variantId: string,
      qty: number,
      availableStock: number
    ): Promise<AddToCartResult> => {
      if (!user) {
        return { ok: false, requiresAuth: true };
      }

      if (availableStock <= 0) {
        toast.error('Stok varian ini sudah habis.');
        return { ok: false };
      }

      if (qty <= 0) {
        toast.error('Jumlah minimal 1 unit.');
        return { ok: false };
      }

      const existing = items.find((item) => item.variant_id === variantId);
      const nextQty = existing ? existing.qty + qty : qty;

      if (nextQty > availableStock) {
        toast.error(
          `Jumlah melebihi sisa stok tersedia (${availableStock} unit).`
        );
        return { ok: false };
      }

      if (existing) {
        const { error } = await supabase
          .from('cart_items')
          .update({ qty: nextQty })
          .eq('id', existing.id);

        if (error) {
          toast.error('Gagal memperbarui keranjang.');
          return { ok: false };
        }
      } else {
        const { error } = await supabase.from('cart_items').insert({
          user_id: user.id,
          variant_id: variantId,
          qty,
        });

        if (error) {
          toast.error('Gagal menambahkan ke keranjang.');
          return { ok: false };
        }
      }

      await fetchCart();
      toast.success('Produk berhasil ditambahkan ke keranjang.');
      return { ok: true };
    },
    [user, items, fetchCart]
  );

  const updateQty = useCallback(
    async (
      cartItemId: string,
      qty: number,
      availableStock: number
    ): Promise<boolean> => {
      if (!user) return false;

      if (qty <= 0) {
        const { error } = await supabase
          .from('cart_items')
          .delete()
          .eq('id', cartItemId);

        if (error) {
          toast.error('Gagal menghapus item keranjang.');
          return false;
        }
        await fetchCart();
        return true;
      }

      if (qty > availableStock) {
        toast.error(`Maksimal stok tersedia adalah ${availableStock} unit.`);
        return false;
      }

      const { error } = await supabase
        .from('cart_items')
        .update({ qty })
        .eq('id', cartItemId);

      if (error) {
        toast.error('Gagal memperbarui jumlah produk.');
        return false;
      }

      await fetchCart();
      return true;
    },
    [user, fetchCart]
  );

  const removeFromCart = useCallback(
    async (cartItemId: string) => {
      if (!user) return;
      const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('id', cartItemId);

      if (error) {
        toast.error('Gagal menghapus item dari keranjang.');
        return;
      }

      toast.success('Item dihapus dari keranjang.');
      await fetchCart();
    },
    [user, fetchCart]
  );

  const clearCart = useCallback(async () => {
    if (!user) return;
    const { error } = await supabase
      .from('cart_items')
      .delete()
      .eq('user_id', user.id);

    if (error) {
      toast.error('Gagal mengosongkan keranjang.');
      return;
    }

    setItems([]);
  }, [user]);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.product_variants?.price ?? 0) * item.qty,
        0
      ),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        loading,
        fetchCart,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart harus digunakan di dalam CartProvider.');
  }
  return context;
}

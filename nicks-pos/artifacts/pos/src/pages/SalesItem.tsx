import React, { useState } from 'react';
import { CenteredModal } from '@/components/CenteredModal';
import { NumericKeypad } from '@/components/NumericKeypad';
import { useListSalesItems, useCreateSalesTransaction, getListSalesItemsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';

const CATEGORIES = [
  'Leather Cleaner', 'Polish & Cream', 'Laces', 'Insoles & Inserts', 'Protector Sprays', 'Shoe Horns', 'Shoe Trees', 'Brushes'
];

type CartItem = { id: number, name: string, price: number, qty: number, stock: number };

export default function SalesItem() {
  const queryClient = useQueryClient();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[1]); // Polish & Cream
  const [cart, setCart] = useState<CartItem[]>([]);
  const [taxable, setTaxable] = useState(true);
  const [receipt, setReceipt] = useState(true);
  const [showPayModal, setShowPayModal] = useState(false);
  const [amountTendered, setAmountTendered] = useState('');
  const [txError, setTxError] = useState('');

  const { data: salesItems = [], isLoading } = useListSalesItems();
  const createTx = useCreateSalesTransaction();

  const currentItems = salesItems.filter(i => i.category === activeCategory);

  // Map id -> current stock from server data (for cart enforcement)
  const stockMap = new Map(salesItems.map(i => [i.id, i.stock]));

  const addToCart = (item: { id: number, name: string, price: number, stock: number }) => {
    if (item.stock <= 0) return; // out of stock — ignore
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        // Don't exceed available stock
        if (existing.qty >= item.stock) return prev;
        return prev.map(i => i.id === item.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1, stock: item.stock }];
    });
  };

  const removeCartItem = (id: number) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const updateQty = (id: number, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const serverStock = stockMap.get(id) ?? i.stock;
        const newQty = Math.min(Math.max(1, i.qty + delta), serverStock);
        return { ...i, qty: newQty, stock: serverStock };
      }
      return i;
    }));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const tax = taxable ? Math.round(subtotal * 0.13 * 100) / 100 : 0;
  const total = Math.round((subtotal + tax) * 100) / 100;

  // Tendered amount in dollars (keypad stores cents as a string)
  const tenderedDollars = amountTendered ? Number(amountTendered) / 100 : 0;
  const shortfall = total - tenderedDollars;
  const isTenderedSufficient = amountTendered !== '' && tenderedDollars >= total;

  const handleCheckout = () => {
    if (cart.length === 0 || createTx.isPending) return;
    setShowPayModal(true);
  };

  const handleCompletePayment = () => {
    if (createTx.isPending || !isTenderedSufficient) return;
    setTxError('');
    createTx.mutate({
      data: {
        paymentMethod: 'Cash',
        receipt,
        taxable,
        // Only send salesItemId + quantity for catalogued items; server derives name/price from DB
        items: cart.map(i => ({ salesItemId: i.id, quantity: i.qty }))
      }
    }, {
      onSuccess: () => {
        setCart([]);
        setShowPayModal(false);
        setAmountTendered('');
        setTxError('');
        // Refresh stock levels after a successful sale
        queryClient.invalidateQueries({ queryKey: getListSalesItemsQueryKey() });
      },
      onError: (err: unknown) => {
        const msg =
          err && typeof err === 'object' && 'data' in err
            ? (err as { data?: { error?: string } }).data?.error
            : undefined;
        if (msg) {
          setTxError(msg);
        } else {
          setTxError('Transaction could not be completed. Check your connection and try again.');
        }
      }
    });
  };

  return (
    /* Stack vertically on mobile/tablet, side-by-side on md+ */
    <div className="flex flex-col md:flex-row h-full bg-bff-surface-2 p-4 md:p-6 gap-4 md:gap-6 overflow-y-auto md:overflow-hidden">
      {/* LEFT: Catalog */}
      <div className="flex-[3] flex flex-col gap-6 min-w-0">

        {/* Category filters — horizontal scroll strip */}
        <div className="flex gap-2 overflow-x-auto pb-2 shrink-0 hide-scrollbar">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`pill-tab border whitespace-nowrap ${
                activeCategory === cat
                  ? 'pill-tab-active border-transparent'
                  : 'pill-tab-inactive border-bff-border bg-white shadow-sm hover:bg-bff-surface-2'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid — 1 col on xs, 2 on sm, 3 on md, 4 on xl */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-white card p-4 sm:p-6 border border-bff-border">
          <h2 className="section-header mb-5 flex items-center justify-between">
            {activeCategory}
            <span className="badge-muted">{currentItems.length} items</span>
          </h2>

          {isLoading ? (
            <div className="flex items-center justify-center h-full text-bff-muted font-bold">Loading catalog...</div>
          ) : currentItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-bff-muted">
              <span className="text-4xl mb-2 opacity-30">📦</span>
              <p className="italic font-medium">No items in this category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {currentItems.map(item => {
                const outOfStock = item.stock <= 0;
                const cartQty = cart.find(c => c.id === item.id)?.qty ?? 0;
                const atMax = cartQty >= item.stock;
                return (
                  <div
                    key={item.id}
                    className={`card border border-bff-border p-4 flex flex-col transition-all group ${
                      outOfStock
                        ? 'opacity-50 cursor-not-allowed'
                        : 'hover:border-bff-accent hover:shadow-md cursor-pointer'
                    }`}
                    onClick={() => !outOfStock && addToCart(item)}
                    role="button"
                    aria-label={outOfStock ? `${item.name} — out of stock` : `Add ${item.name} to cart`}
                    tabIndex={outOfStock ? -1 : 0}
                    onKeyDown={e => { if (!outOfStock && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); addToCart(item); } }}
                  >
                    <div className={`w-full h-24 bg-bff-surface-2 rounded-xl mb-3 flex items-center justify-center text-3xl ${!outOfStock ? 'group-hover:scale-105' : ''} transition-transform`}>
                      🛍️
                    </div>
                    <div className="font-bold text-sm line-clamp-2 leading-tight mb-1">{item.name}</div>
                    <div className="mt-1 text-xs font-medium">
                      {outOfStock ? (
                        <span className="text-bff-danger font-bold">Out of stock</span>
                      ) : (
                        <span className={item.stock < 5 ? 'text-bff-danger' : 'text-bff-muted'}>
                          {item.stock} in stock
                        </span>
                      )}
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="font-mono font-bold text-lg text-bff-accent-dark">${item.price.toFixed(2)}</span>
                      <button
                        type="button"
                        aria-label={`Add ${item.name} to cart`}
                        disabled={outOfStock || atMax}
                        onClick={e => { e.stopPropagation(); if (!outOfStock && !atMax) addToCart(item); }}
                        className="w-8 h-8 rounded-full bg-bff-nav text-white flex items-center justify-center font-bold md:opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-30"
                      >+</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Cart Sidebar — full width on mobile, fixed max-width sidebar on md+ */}
      <div className="w-full md:max-w-md bg-bff-sidebar rounded-2xl border border-bff-border shadow-sm flex flex-col overflow-hidden md:shrink-0">
        <div className="p-4 sm:p-5 border-b border-bff-border bg-white flex justify-between items-center shrink-0">
          <h2 className="section-header flex items-center gap-2">
            🛒 Current Order
          </h2>
          {cart.length > 0 && <span className="badge-success">{cart.reduce((s,i)=>s+i.qty,0)}</span>}
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-white">
          {cart.length === 0 ? (
            <div className="m-auto text-center text-bff-muted font-medium italic">Cart is empty.<br/>Select items to add.</div>
          ) : (
            cart.map(item => {
              const serverStock = stockMap.get(item.id) ?? item.stock;
              const atMax = item.qty >= serverStock;
              return (
                <div key={item.id} className="card p-3 border border-bff-border flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <div className="font-bold text-sm leading-tight pr-4">{item.name}</div>
                    <div className="font-mono font-bold">${(item.price * item.qty).toFixed(2)}</div>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <div className="flex items-center gap-1 bg-bff-surface-2 rounded-lg p-1 border border-bff-border">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="w-6 h-6 rounded-md bg-white hover:bg-bff-border text-bff-text font-bold"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >-</button>
                      <span className="w-8 text-center font-bold text-sm">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        disabled={atMax}
                        className="w-6 h-6 rounded-md bg-white hover:bg-bff-border text-bff-text font-bold disabled:opacity-40"
                        aria-label={`Increase quantity of ${item.name}`}
                        title={atMax ? `Only ${serverStock} in stock` : undefined}
                      >+</button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-xs font-semibold text-bff-danger hover:underline"
                    >Remove</button>
                  </div>
                  {atMax && (
                    <p className="text-xs text-bff-danger font-medium">Max stock reached ({serverStock})</p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Cart Totals & Checkout */}
        <div className="bg-white border-t border-bff-border p-4 sm:p-5 shrink-0 flex flex-col gap-4">

          <div className="flex gap-2">
            <button onClick={() => setTaxable(!taxable)} className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${taxable ? 'bg-bff-nav text-white border-bff-nav' : 'bg-white text-bff-muted border-bff-border hover:bg-bff-surface-2'}`}>
              TAX {taxable ? 'ON' : 'OFF'}
            </button>
            <button onClick={() => setReceipt(!receipt)} className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${receipt ? 'bg-bff-nav text-white border-bff-nav' : 'bg-white text-bff-muted border-bff-border hover:bg-bff-surface-2'}`}>
              RECEIPT {receipt ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="pt-2 border-t border-bff-border/50">
            <div className="flex justify-between mb-1 text-sm text-bff-muted font-medium">
              <span>Subtotal</span>
              <span className="font-mono">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between mb-3 text-sm text-bff-muted font-medium">
              <span>Tax {taxable ? '(13%)' : '(Exempt)'}</span>
              <span className="font-mono">${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-end border-t border-bff-border pt-3">
              <span className="text-lg font-bold text-bff-text">Total</span>
              <span className="text-3xl font-mono font-bold text-bff-accent-dark">${total.toFixed(2)}</span>
            </div>
          </div>

          <button
            onClick={handleCheckout}
            disabled={cart.length === 0 || createTx.isPending}
            className={`btn-primary w-full py-4 text-lg shadow-sm ${cart.length === 0 || createTx.isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {createTx.isPending ? 'Processing…' : 'Checkout →'}
          </button>
        </div>
      </div>

      {/* Payment Modal — stacks vertically on small screens */}
      <CenteredModal
        isOpen={showPayModal}
        onClose={() => { if (!createTx.isPending) { setShowPayModal(false); setTxError(''); } }}
        title="Payment"
      >
        <div className="flex flex-col sm:flex-row gap-6 p-4 sm:p-6">
          {/* Amount info + complete button */}
          <div className="flex-1 flex flex-col justify-center sm:border-r sm:border-bff-border sm:pr-8">
            <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-2 text-center">Amount Due</div>
            <div className="text-4xl sm:text-5xl font-mono font-bold text-bff-nav mb-6 sm:mb-8 text-center">${total.toFixed(2)}</div>

            <div className="text-sm font-semibold text-bff-muted uppercase tracking-wider mb-2 text-center">Amount Tendered</div>
            <div className="bg-bff-surface-2 border border-bff-border rounded-xl h-16 flex items-center justify-center text-3xl font-mono font-bold mb-3">
              {amountTendered ? `$${tenderedDollars.toFixed(2)}` : <span className="opacity-30">____</span>}
            </div>

            {/* Shortfall warning when tendered < total */}
            {amountTendered !== '' && !isTenderedSufficient && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800 text-center mb-3"
              >
                Short by ${shortfall.toFixed(2)} — please collect more cash
              </div>
            )}

            {txError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 flex items-center gap-2 mb-4"
              >
                <span className="shrink-0">✕</span>
                <span className="flex-1">{txError}</span>
                <button
                  onClick={() => setTxError('')}
                  className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
                  aria-label="Dismiss error"
                >×</button>
              </div>
            )}

            <button
              onClick={handleCompletePayment}
              disabled={createTx.isPending || !isTenderedSufficient}
              className="btn-primary py-4 w-full text-lg shadow-sm disabled:opacity-50"
              title={!isTenderedSufficient && amountTendered !== '' ? `Tendered amount is $${shortfall.toFixed(2)} short` : undefined}
            >
              {createTx.isPending ? 'Processing...' : 'Complete Payment'}
            </button>
          </div>

          {/* Numeric keypad — full width on mobile, fixed on sm+ */}
          <div className="w-full sm:w-[300px] sm:shrink-0">
            <NumericKeypad value={amountTendered} onChange={setAmountTendered} />
            <div className="grid grid-cols-4 gap-2 mt-4">
              {[5, 10, 20, 50].map(amt => (
                <button
                  key={amt}
                  onClick={() => setAmountTendered((amt * 100).toString())}
                  className="btn-secondary py-2 font-mono font-bold text-sm border border-bff-border bg-white hover:bg-bff-surface-2 shadow-sm"
                >
                  ${amt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}

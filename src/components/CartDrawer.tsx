import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import type { CartItem, Coupon } from '../types';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  couponDiscount: number;
  onClose: () => void;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onApplyCoupon: (coupon: Coupon | null, discount: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  appliedCoupon,
  couponDiscount,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyCoupon,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [couponCode, setCouponCode] = useState(appliedCoupon?.code || '');
  const [couponMsg, setCouponMsg] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.discountedPrice * item.quantity, 0);
  const effectiveDiscount = appliedCoupon && subtotal >= appliedCoupon.minOrderAmount ? couponDiscount : 0;
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const deliveryCharge = afterDiscount >= 999 || afterDiscount === 0 ? 0 : 79;
  const totalAmount = afterDiscount + deliveryCharge;

  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponMsg('');
    try {
      const res = await api.post<{ coupon: Coupon; discountAmount: number }>('/api/coupons/validate', {
        code,
        subtotal,
      });
      onApplyCoupon(res.coupon, res.discountAmount);
      setCouponMsg(`Applied ${res.coupon.code}: -${formatINR(res.discountAmount)}`);
    } catch (err) {
      onApplyCoupon(null, 0);
      setCouponMsg((err as Error).message);
    } finally {
      setCouponLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-label="Shopping Cart"
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Your Cart</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {items.reduce((s, i) => s + i.quantity, 0)} items
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-3">
              <ShoppingBag className="w-12 h-12 text-slate-300" />
              <p className="font-semibold text-slate-900">Your cart is empty</p>
              <p className="text-sm text-slate-500 max-w-xs">
                Explore electronics, mobiles, fashion, and home essentials to add items here.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex gap-4 pb-4 border-b border-slate-100 last:border-none"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 truncate">{product.brand}</p>
                  <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                    {product.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                    <span className="text-sm font-bold text-slate-900">
                      {formatINR(product.discountedPrice * quantity)}
                    </span>
                    {quantity > 1 && (
                      <span className="text-xs text-slate-400">
                        ({formatINR(product.discountedPrice)} each)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-slate-300 rounded-md">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, quantity - 1)}
                        aria-label={`Decrease quantity for ${product.name}`}
                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, Math.min(product.stock, quantity + 1))}
                        aria-label={`Increase quantity for ${product.name}`}
                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(product.id)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Summary & Checkout */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 px-6 py-5 bg-slate-50 space-y-4">
            {/* Coupon Input */}
            <div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon (WELCOME10, FESTIVE500)"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                  />
                </div>
                <button
                  type="button"
                  disabled={couponLoading}
                  onClick={handleApplyCoupon}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </div>
              {couponMsg && (
                <p className={`text-xs mt-1.5 ${effectiveDiscount > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                  {couponMsg}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Coupon ({appliedCoupon?.code})</span>
                  <span>-{formatINR(effectiveDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges</span>
                <span>{deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}</span>
              </div>
              {deliveryCharge > 0 && (
                <p className="text-[11px] text-slate-500">
                  Add {formatINR(999 - afterDiscount)} more for free delivery.
                </p>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Amount</span>
                <span>{formatINR(totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, formatINR } from '../lib/format';
import type { CartItem, Coupon, Order, PaymentMethod, User } from '../types';

interface CheckoutViewProps {
  items: CartItem[];
  user: User | null;
  appliedCoupon: Coupon | null;
  couponDiscount: number;
  onBackToShop: () => void;
  onRequireAuth: () => void;
  onOrderConfirmed: (order: Order) => void;
}

export function CheckoutView({
  items,
  user,
  appliedCoupon,
  couponDiscount,
  onBackToShop,
  onRequireAuth,
  onOrderConfirmed,
}: CheckoutViewProps) {
  const defaultAddr = user?.addresses.find((a) => a.isDefault) || user?.addresses[0];

  const [fullName, setFullName] = useState(defaultAddr?.fullName || user?.name || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || user?.phone || '');
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [stateName, setStateName] = useState(defaultAddr?.state || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [saveAddress, setSaveAddress] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Razorpay Test Gateway Modal State
  const [gatewayModal, setGatewayModal] = useState<{
    open: boolean;
    gatewayOrderId: string;
    amount: number;
    mode: string;
    upiId: string;
    cardLast4: string;
    activeTab: 'upi' | 'card' | 'netbanking';
  } | null>(null);

  const subtotal = items.reduce((s, i) => s + i.product.discountedPrice * i.quantity, 0);
  const effectiveDiscount = appliedCoupon && subtotal >= appliedCoupon.minOrderAmount ? couponDiscount : 0;
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const deliveryCharge = afterDiscount >= 999 || afterDiscount === 0 ? 0 : 79;
  const totalAmount = afterDiscount + deliveryCharge;

  const selectSavedAddress = (addrId: string) => {
    const found = user?.addresses.find((a) => a.id === addrId);
    if (!found) return;
    setFullName(found.fullName);
    setPhone(found.phone);
    setStreet(found.street);
    setCity(found.city);
    setStateName(found.state);
    setPostalCode(found.postalCode);
  };

  const buildOrderPayload = () => ({
    items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
    couponCode: appliedCoupon?.code || '',
    shipping: {
      fullName: fullName.trim(),
      phone: phone.trim(),
      street: street.trim(),
      city: city.trim(),
      state: stateName.trim(),
      postalCode: postalCode.trim(),
    },
  });

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      if (saveAddress) {
        await api.post('/api/auth/addresses', {
          label: 'Saved Checkout',
          fullName,
          phone,
          street,
          city,
          state: stateName,
          postalCode,
          isDefault: user.addresses.length === 0,
        }).catch(() => {});
      }

      if (paymentMethod === 'COD') {
        const res = await api.post<{ order: Order }>('/api/orders', {
          ...buildOrderPayload(),
          paymentMethod: 'COD',
        });
        onOrderConfirmed(res.order);
        return;
      }

      // Initialize Razorpay / Test Gateway Order on Server
      const gw = await api.post<{
        mode: string;
        gatewayOrderId: string;
        amount: number;
      }>('/api/payments/create-order', {
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        couponCode: appliedCoupon?.code || '',
      });

      setGatewayModal({
        open: true,
        gatewayOrderId: gw.gatewayOrderId,
        amount: gw.amount,
        mode: gw.mode,
        upiId: 'customer@okaxis',
        cardLast4: '4242',
        activeTab: paymentMethod === 'Card' ? 'card' : 'upi',
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteTestPayment = async () => {
    if (!gatewayModal) return;
    setSubmitting(true);
    setError('');
    try {
      const authRes = await api.post<{
        gatewayOrderId: string;
        paymentId: string;
        signature: string;
      }>('/api/payments/authorize-test', {
        gatewayOrderId: gatewayModal.gatewayOrderId,
      });

      const orderRes = await api.post<{ order: Order }>('/api/orders', {
        ...buildOrderPayload(),
        paymentMethod,
        paymentVerification: authRes,
      });

      setGatewayModal(null);
      onOrderConfirmed(orderRes.order);
    } catch (err) {
      setError((err as Error).message);
      setGatewayModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">Your Cart is Empty</h1>
        <p className="text-sm text-slate-600">Add products before proceeding to checkout.</p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-5 py-2.5 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 cursor-pointer"
        >
          Browse Products
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Continue shopping
      </button>

      <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-8">
        Secure Checkout
      </h1>

      {!user && (
        <div className="mb-6 bg-orange-50 border border-orange-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-slate-800">
            Sign in or create a POORVIK MART account to place your order and track delivery updates.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 shrink-0 cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Shipping & Payment Options */}
        <div className="lg:col-span-7 space-y-6">
          {/* Saved Addresses Selector */}
          {user && user.addresses.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MapPin className="w-4 h-4 text-orange-600" />
                <span>Saved Delivery Addresses</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {user.addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => selectSavedAddress(addr.id)}
                    className="text-left p-3 rounded-lg border border-slate-200 hover:border-orange-500 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900">{addr.label} · {addr.fullName}</div>
                    <div className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Delivery Address Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">1. Delivery Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address / House / Flat</label>
              <input
                type="text"
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Flat 402, Sapphire Residency, MG Road"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Karnataka"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">PIN Code</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="560001"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                />
              </div>
            </div>

            {user && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                Save this delivery address to my profile
              </label>
            )}
          </div>

          {/* Payment Options */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">2. Payment Method</h2>
              <span className="text-xs text-slate-500">Razorpay Test Mode Ready</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'UPI' as PaymentMethod,
                  title: 'UPI Instant Pay',
                  desc: 'GPay, PhonePe, Paytm, BHIM UPI',
                  icon: Smartphone,
                },
                {
                  id: 'Card' as PaymentMethod,
                  title: 'Credit / Debit Card',
                  desc: 'Visa, Mastercard, RuPay via Razorpay',
                  icon: CreditCard,
                },
                {
                  id: 'Razorpay' as PaymentMethod,
                  title: 'NetBanking & Wallets',
                  desc: 'All major Indian banks (Test Gateway)',
                  icon: ShieldCheck,
                },
                {
                  id: 'COD' as PaymentMethod,
                  title: 'Cash on Delivery (COD)',
                  desc: 'Pay in cash or UPI upon doorstep arrival',
                  icon: Truck,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'border-orange-600 bg-orange-50/70 ring-1 ring-orange-600'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <Icon className={`w-4 h-4 ${active ? 'text-orange-600' : 'text-slate-600'}`} />
                      <span className="text-sm font-semibold text-slate-900">{opt.title}</span>
                    </div>
                    <p className="text-xs text-slate-500">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-slate-900">Order Summary</h2>

          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="py-3 flex items-center gap-3">
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{product.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">Qty: {quantity}</p>
                </div>
                <span className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatINR(product.discountedPrice * quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Items Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {effectiveDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span>-{formatINR(effectiveDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span>{deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold text-slate-900 pt-3 border-t border-slate-200">
              <span>Total Payable</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {submitting
              ? 'Processing...'
              : paymentMethod === 'COD'
              ? `Place COD Order (${formatINR(totalAmount)})`
              : `Pay ${formatINR(totalAmount)} Securely`}
          </button>
        </aside>
      </form>

      {/* Razorpay Test Mode Checkout Modal */}
      {gatewayModal?.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-orange-400 font-semibold">RAZORPAY TEST CHECKOUT</p>
                <p className="font-display text-lg font-bold">POORVIK MART</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xs text-slate-400">Payable</p>
                <p className="text-lg font-bold">{formatINR(gatewayModal.amount)}</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
                {(['upi', 'card', 'netbanking'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setGatewayModal({ ...gatewayModal, activeTab: tab })}
                    className={`flex-1 py-2 rounded-md uppercase transition-colors cursor-pointer ${
                      gatewayModal.activeTab === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {gatewayModal.activeTab === 'upi' && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Enter UPI ID (Test Mode)</label>
                  <input
                    type="text"
                    value={gatewayModal.upiId}
                    onChange={(e) => setGatewayModal({ ...gatewayModal, upiId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                  <p className="text-xs text-slate-500">Test UPI ID accepted immediately in sandbox mode.</p>
                </div>
              )}

              {gatewayModal.activeTab === 'card' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Test Card Number</label>
                    <input
                      type="text"
                      readOnly
                      value={`4111 •••• •••• ${gatewayModal.cardLast4}`}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-slate-50"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      readOnly
                      value="12/28"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-slate-50"
                    />
                    <input
                      type="text"
                      readOnly
                      value="•••"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-slate-50"
                    />
                  </div>
                </div>
              )}

              {gatewayModal.activeTab === 'netbanking' && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Select Test Bank</label>
                  <select className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                    <option>HDFC Bank (Test Sandbox)</option>
                    <option>ICICI Bank (Test Sandbox)</option>
                    <option>State Bank of India (Test Sandbox)</option>
                    <option>Axis Bank (Test Sandbox)</option>
                  </select>
                </div>
              )}

              <div className="text-[11px] font-mono text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                Gateway Order: {gatewayModal.gatewayOrderId}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setGatewayModal(null)}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCompleteTestPayment}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Verifying...' : 'Authorize Payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface OrderConfirmedViewProps {
  order: Order;
  onTrackOrder: (orderNumber: string) => void;
  onContinueShopping: () => void;
}

export function OrderConfirmedView({
  order,
  onTrackOrder,
  onContinueShopping,
}: OrderConfirmedViewProps) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-700">Order Confirmed</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
              Thank you, {order.shipping.fullName}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Order <span className="font-mono font-semibold text-slate-900">{order.orderNumber}</span> placed on{' '}
              {formatDateTime(order.createdAt)}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 text-sm">
          <div>
            <p className="text-xs text-slate-500">Payment</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {order.paymentMethod} · {order.paymentStatus}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Delivery To</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {order.shipping.city}, {order.shipping.postalCode}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Order Total</p>
            <p className="font-bold text-slate-900 mt-0.5 tabular-nums">{formatINR(order.totalAmount)}</p>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Items Ordered</h2>
          {order.items.map((item) => (
            <div key={item.productId} className="flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover bg-slate-100"
                />
                <div>
                  <p className="font-medium text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">Qty {item.quantity}</p>
                </div>
              </div>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatINR(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-4">
          <button
            type="button"
            onClick={() => onTrackOrder(order.orderNumber)}
            className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
          >
            Track Order Status
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}

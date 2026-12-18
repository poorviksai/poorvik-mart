import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Package, Search, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, formatINR } from '../lib/format';
import type { Order, OrderStatus } from '../types';

interface TrackOrderViewProps {
  initialOrderNumber?: string;
}

const PROGRESS_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export function TrackOrderView({ initialOrderNumber = '' }: TrackOrderViewProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<{
    order: Partial<Order> & {
      orderNumber: string;
      status: OrderStatus;
      timeline: Array<{ status: OrderStatus; timestamp: string; note: string }>;
      createdAt: string;
      paymentMethod: string;
      paymentStatus: string;
    };
    fullAccess: boolean;
  } | null>(null);

  const performTrack = async (num: string, ph: string) => {
    const clean = num.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const qs = ph.trim() ? `?phone=${encodeURIComponent(ph.trim())}` : '';
      const res = await api.get<{
        order: Partial<Order> & {
          orderNumber: string;
          status: OrderStatus;
          timeline: Array<{ status: OrderStatus; timestamp: string; note: string }>;
          createdAt: string;
          paymentMethod: string;
          paymentStatus: string;
        };
        fullAccess: boolean;
      }>(`/api/orders/track/${encodeURIComponent(clean)}${qs}`);
      setTracked(res);
    } catch (err) {
      setTracked(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      setOrderNumber(initialOrderNumber);
      performTrack(initialOrderNumber, '');
    }
  }, [initialOrderNumber]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    performTrack(orderNumber, phone);
  };

  const activeIdx = tracked
    ? tracked.order.status === 'Cancelled'
      ? -1
      : PROGRESS_STEPS.indexOf(tracked.order.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Track Your Order</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter your POORVIK MART order number (e.g. PM-123456-AB12) to view live dispatch milestones.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Order Number</label>
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="PM-XXXXXX-XXXX"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Mobile Number (for full receipt)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Optional last 4+ digits"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <div className="sm:col-span-3 flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-[42px] px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking...' : 'Track'}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {tracked && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Order Reference</p>
              <p className="font-mono text-lg font-bold text-slate-900">{tracked.order.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Current Status</p>
              <p className="text-base font-bold text-orange-600">{tracked.order.status}</p>
            </div>
          </div>

          {tracked.order.status === 'Cancelled' ? (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
              This order was cancelled. Contact support if you need assistance with a refund.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {PROGRESS_STEPS.map((step, idx) => {
                const completed = idx <= activeIdx;
                return (
                  <div
                    key={step}
                    className={`p-3 rounded-lg border text-center ${
                      completed
                        ? 'bg-orange-50 border-orange-300 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <div className="flex justify-center mb-1.5">
                      {completed ? (
                        <CheckCircle2 className="w-5 h-5 text-orange-600" />
                      ) : idx === 3 ? (
                        <Truck className="w-5 h-5" />
                      ) : (
                        <Package className="w-5 h-5" />
                      )}
                    </div>
                    <p className="text-xs font-semibold leading-tight">{step}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Timeline Log */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Shipment Updates</h2>
            <div className="space-y-2.5">
              {tracked.order.timeline.map((evt, i) => (
                <div key={`${evt.status}-${i}`} className="flex items-start justify-between gap-4 text-sm py-2 border-b border-slate-100 last:border-none">
                  <div>
                    <p className="font-semibold text-slate-900">{evt.status}</p>
                    <p className="text-xs text-slate-600">{evt.note}</p>
                  </div>
                  <span className="text-xs text-slate-500 font-mono shrink-0">
                    {formatDateTime(evt.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {tracked.fullAccess && tracked.order.items && tracked.order.totalAmount !== undefined && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-900">Order Total</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatINR(tracked.order.totalAmount)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

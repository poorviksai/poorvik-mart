import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Heart, LogOut, MapPin, Package, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, formatINR } from '../lib/format';
import type { Order, Product, User } from '../types';
import { ProductCard } from './ProductCard';

interface AccountViewProps {
  user: User | null;
  allProducts: Product[];
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onOpenAuth: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onTrackOrder: (orderNumber: string) => void;
  onOpenAdmin: () => void;
}

export function AccountView({
  user,
  allProducts,
  onUserUpdated,
  onLogout,
  onOpenAuth,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onTrackOrder,
  onOpenAdmin,
}: AccountViewProps) {
  const [tab, setTab] = useState<'orders' | 'addresses' | 'wishlist' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Profile form
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileMsg, setProfileMsg] = useState('');

  // Address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [fullName, setFullName] = useState(user?.name || '');
  const [addrPhone, setAddrPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone);
    setLoadingOrders(true);
    api
      .get<{ orders: Order[] }>('/api/orders/my')
      .then((res) => setOrders(res.orders))
      .catch(() => {})
      .finally(() => setLoadingOrders(false));
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <UserIcon className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">Your POORVIK MART Account</h1>
        <p className="text-sm text-slate-600">
          Sign in to manage your profile, saved delivery addresses, wishlist, and order history.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const wishlistProducts = allProducts.filter((p) => user.wishlist.includes(p.id));

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      const res = await api.put<{ user: User }>('/api/auth/profile', { name, phone });
      onUserUpdated(res.user);
      setProfileMsg('Profile details saved.');
    } catch (err) {
      setProfileMsg((err as Error).message);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ user: User }>('/api/auth/addresses', {
        label,
        fullName,
        phone: addrPhone,
        street,
        city,
        state: stateName,
        postalCode,
        isDefault: user.addresses.length === 0,
      });
      onUserUpdated(res.user);
      setShowAddrForm(false);
      setStreet('');
      setCity('');
      setStateName('');
      setPostalCode('');
    } catch (err) {
      setProfileMsg((err as Error).message);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const res = await api.delete<{ user: User }>(`/api/auth/addresses/${id}`);
    onUserUpdated(res.user);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Hello, {user.name}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {user.email} · {user.role === 'admin' ? 'Store Administrator' : 'Customer Account'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Account Navigation */}
        <aside className="lg:col-span-3">
          <div className="bg-white border border-slate-200 rounded-xl p-2 space-y-1">
            {[
              { id: 'orders' as const, label: 'Order History', icon: Package },
              { id: 'addresses' as const, label: 'Saved Addresses', icon: MapPin },
              { id: 'wishlist' as const, label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
              { id: 'profile' as const, label: 'Profile Settings', icon: UserIcon },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Tab Viewport */}
        <div className="lg:col-span-9">
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900">Your Orders</h2>
              {loadingOrders ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
                  Loading orders...
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  You have not placed any orders yet.
                </div>
              ) : (
                orders.map((order) => (
                  <article key={order.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-100">
                      <div>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-slate-500 ml-3">
                          Placed {formatDateTime(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-700">
                          Status: <span className="text-orange-600">{order.status}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onTrackOrder(order.orderNumber)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          Track Package
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div key={item.productId} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.image}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded object-cover bg-slate-100"
                            />
                            <span className="text-slate-900 font-medium">{item.name}</span>
                            <span className="text-xs text-slate-500 tabular-nums">× {item.quantity}</span>
                          </div>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-between text-xs text-slate-600">
                      <span>
                        Payment: {order.paymentMethod} ({order.paymentStatus})
                      </span>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        Total: {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900">Saved Delivery Addresses</h2>
                <button
                  type="button"
                  onClick={() => setShowAddrForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Address
                </button>
              </div>

              {showAddrForm && (
                <form
                  onSubmit={handleAddAddress}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      type="text"
                      required
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="Label (Home / Work)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Recipient name"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <input
                      type="tel"
                      required
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="Mobile number"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Street / Apartment / Landmark"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="State"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="PIN Code"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddrForm(false)}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Address
                    </button>
                  </div>
                </form>
              )}

              {user.addresses.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No saved addresses yet. Add one for faster checkout.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {user.addresses.map((addr) => (
                    <div key={addr.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          {addr.label} {addr.isDefault ? '· Default' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          aria-label="Delete address"
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{addr.fullName}</p>
                      <p className="text-xs text-slate-600">
                        {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">{addr.phone}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900">Saved Wishlist</h2>
              {wishlistProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  Your wishlist is empty. Click the heart icon on any product to save it here.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlistProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isWishlisted={true}
                      onOpenProduct={onOpenProduct}
                      onAddToCart={onAddToCart}
                      onBuyNow={onBuyNow}
                      onToggleWishlist={onToggleWishlist}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-xl p-6 max-w-lg space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-slate-900">Profile Settings</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              {profileMsg && <p className="text-xs font-medium text-emerald-700">{profileMsg}</p>}
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

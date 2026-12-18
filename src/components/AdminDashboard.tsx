import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Edit3,
  FolderKanban,
  HelpCircle,
  Lock,
  Package,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import { formatDate, formatDateTime, formatINR } from '../lib/format';
import type {
  AdminStats,
  Category,
  Coupon,
  Order,
  OrderStatus,
  Product,
  SupportTicket,
  User,
} from '../types';

interface AdminDashboardProps {
  user: User | null;
  onUserUpdated: (user: User) => void;
  onCatalogChanged: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export function AdminDashboard({
  user,
  onUserUpdated,
  onCatalogChanged,
}: AdminDashboardProps) {
  const [adminStatus, setAdminStatus] = useState<{ adminConfigured: boolean; envOverride: boolean } | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupName, setSetupName] = useState('Store Administrator');
  const [setupPhone, setSetupPhone] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'categories' | 'orders' | 'users' | 'coupons' | 'support'>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');

  // Product Editor Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCategory, setProdCategory] = useState('Electronics');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodDiscPrice, setProdDiscPrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodBestSeller, setProdBestSeller] = useState(false);
  const [prodNewArrival, setProdNewArrival] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);
  const [prodSearch, setProdSearch] = useState('');

  // Category Form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Coupon Form
  const [coupCode, setCoupCode] = useState('');
  const [coupDesc, setCoupDesc] = useState('');
  const [coupType, setCoupType] = useState<'percent' | 'flat'>('percent');
  const [coupValue, setCoupValue] = useState('10');
  const [coupMin, setCoupMin] = useState('999');
  const [coupMax, setCoupMax] = useState('1000');

  useEffect(() => {
    api
      .get<{ adminConfigured: boolean; envOverride: boolean }>('/api/auth/admin/status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus({ adminConfigured: true, envOverride: false }));
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoadingData(true);
    try {
      const [statsRes, prodRes, catRes, ordRes, usrRes, coupRes, supRes] = await Promise.all([
        api.get<AdminStats>('/api/admin/stats'),
        api.get<{ products: Product[] }>('/api/products?sort=newest'),
        api.get<{ categories: Category[] }>('/api/categories'),
        api.get<{ orders: Order[] }>('/api/admin/orders'),
        api.get<{ users: User[] }>('/api/admin/users'),
        api.get<{ coupons: Coupon[] }>('/api/admin/coupons'),
        api.get<{ tickets: SupportTicket[] }>('/api/admin/support'),
      ]);
      setStats(statsRes);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setUsers(usrRes.users);
      setCoupons(coupRes.coupons);
      setTickets(supRes.tickets);
    } catch (err) {
      setBannerMsg((err as Error).message);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await api.post<{ token: string; user: User }>('/api/auth/admin/bootstrap', {
        name: setupName,
        email: loginEmail,
        phone: setupPhone,
        password: loginPassword,
      });
      setAuthToken(res.token);
      onUserUpdated(res.user);
      setAdminStatus({ adminConfigured: true, envOverride: false });
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await api.post<{ token: string; user: User }>('/api/auth/login', {
        email: loginEmail,
        password: loginPassword,
        portal: 'admin',
      });
      setAuthToken(res.token);
      onUserUpdated(res.user);
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthLoading(false);
    }
  };

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdName('');
    setProdBrand('POORVIK MART');
    setProdCategory(categories[0]?.name || 'Electronics');
    setProdDesc('');
    setProdImage('/src/assets/images/prod_electronics_headphones_1797570208172.jpg');
    setProdOrigPrice('2999');
    setProdDiscPrice('1999');
    setProdStock('25');
    setProdFeatured(false);
    setProdBestSeller(false);
    setProdNewArrival(true);
    setShowProductModal(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setProdName(prod.name);
    setProdBrand(prod.brand);
    setProdCategory(prod.category);
    setProdDesc(prod.description);
    setProdImage(prod.image);
    setProdOrigPrice(String(prod.originalPrice));
    setProdDiscPrice(String(prod.discountedPrice));
    setProdStock(String(prod.stock));
    setProdFeatured(prod.isFeatured);
    setProdBestSeller(prod.isBestSeller);
    setProdNewArrival(prod.isNewArrival);
    setShowProductModal(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setBannerMsg('');
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await api.post<{ url: string; provider: string }>('/api/admin/upload', form);
      setProdImage(res.url);
      setBannerMsg(`Image uploaded (${res.provider}).`);
    } catch (err) {
      setBannerMsg((err as Error).message);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProd(true);
    setBannerMsg('');
    try {
      const payload = {
        name: prodName,
        brand: prodBrand,
        category: prodCategory,
        description: prodDesc,
        image: prodImage,
        originalPrice: Number(prodOrigPrice),
        discountedPrice: Number(prodDiscPrice),
        stock: Number(prodStock),
        isFeatured: prodFeatured,
        isBestSeller: prodBestSeller,
        isNewArrival: prodNewArrival,
      };
      if (editingProduct) {
        await api.put(`/api/admin/products/${editingProduct.id}`, payload);
        setBannerMsg(`Updated product "${prodName}".`);
      } else {
        await api.post('/api/admin/products', payload);
        setBannerMsg(`Created product "${prodName}".`);
      }
      setShowProductModal(false);
      await loadAdminData();
      onCatalogChanged();
    } catch (err) {
      setBannerMsg((err as Error).message);
    } finally {
      setSavingProd(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    await api.delete(`/api/admin/products/${id}`);
    setBannerMsg('Product deleted.');
    await loadAdminData();
    onCatalogChanged();
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/categories', { name: catName, description: catDesc });
      setCatName('');
      setCatDesc('');
      setBannerMsg('Category added.');
      await loadAdminData();
      onCatalogChanged();
    } catch (err) {
      setBannerMsg((err as Error).message);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    await api.delete(`/api/admin/categories/${id}`);
    await loadAdminData();
    onCatalogChanged();
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    await api.patch(`/api/admin/orders/${orderId}/status`, { status });
    setBannerMsg(`Order status updated to ${status}.`);
    await loadAdminData();
  };

  const handleToggleUserRole = async (target: User) => {
    const nextRole = target.role === 'admin' ? 'customer' : 'admin';
    try {
      await api.patch(`/api/admin/users/${target.id}/role`, { role: nextRole });
      await loadAdminData();
    } catch (err) {
      setBannerMsg((err as Error).message);
    }
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/coupons', {
        code: coupCode,
        description: coupDesc,
        discountType: coupType,
        value: Number(coupValue),
        minOrderAmount: Number(coupMin),
        maxDiscountAmount: Number(coupMax),
      });
      setCoupCode('');
      setCoupDesc('');
      setBannerMsg('Coupon created.');
      await loadAdminData();
    } catch (err) {
      setBannerMsg((err as Error).message);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    await api.delete(`/api/admin/coupons/${id}`);
    await loadAdminData();
  };

  const handleResolveTicket = async (id: string) => {
    await api.patch(`/api/admin/support/${id}/resolve`, {});
    await loadAdminData();
  };

  // Unauthenticated or Non-Admin Gate
  if (!user || user.role !== 'admin') {
    const needsBootstrap = adminStatus && !adminStatus.adminConfigured;

    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-slate-900 text-white px-6 py-5">
            <div className="flex items-center gap-2 text-orange-400 text-xs font-semibold mb-1">
              <Lock className="w-3.5 h-3.5" />
              <span>ADMINISTRATION PORTAL</span>
            </div>
            <h1 className="font-display text-xl font-bold">
              {needsBootstrap ? 'Claim Store Admin Account' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {needsBootstrap
                ? 'First-run setup: create the primary administrator account for POORVIK MART.'
                : 'Sign in with administrator credentials to manage products, orders, and revenue.'}
            </p>
          </div>

          <div className="p-6 space-y-4">
            {user && user.role !== 'admin' && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Signed in as customer ({user.email}). Sign in with an administrator account to continue.
              </div>
            )}
            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {authError}
              </div>
            )}

            {needsBootstrap ? (
              <form onSubmit={handleAdminBootstrap} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Name</label>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@poorvikmart.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={setupPhone}
                    onChange={(e) => setSetupPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Choose Admin Password (8+ chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {authLoading ? 'Creating Admin...' : 'Claim Admin Access'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@poorvikmart.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {authLoading ? 'Verifying...' : 'Sign In to Admin Panel'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(prodSearch.toLowerCase()) ||
      p.brand.toLowerCase().includes(prodSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
        <div>
          <p className="text-xs font-semibold text-orange-600">POORVIK MART · STORE CONSOLE</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openNewProductModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="mb-6 p-3.5 rounded-lg bg-slate-900 text-white text-xs flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg('')} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Admin Sidebar */}
        <aside className="lg:col-span-3">
          <nav className="bg-white border border-slate-200 rounded-xl p-2 space-y-1">
            {[
              { id: 'overview' as const, label: 'Sales & Analytics', icon: BarChart3 },
              { id: 'products' as const, label: `Products (${products.length})`, icon: ShoppingBag },
              { id: 'categories' as const, label: `Categories (${categories.length})`, icon: FolderKanban },
              { id: 'orders' as const, label: `Orders (${orders.length})`, icon: Package },
              { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
              { id: 'coupons' as const, label: `Coupons (${coupons.length})`, icon: Tag },
              { id: 'support' as const, label: `Support (${tickets.length})`, icon: HelpCircle },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {loadingData && !stats && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
              Loading store metrics...
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Gross Revenue</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {formatINR(stats.totalRevenue)}
                  </p>
                  <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                    Paid: {formatINR(stats.paidRevenue)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Total Orders</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.totalOrders}
                  </p>
                  <p className="text-xs text-orange-600 mt-1 tabular-nums">
                    {stats.pendingOrders} awaiting dispatch
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Catalog Products</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.totalProducts}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {stats.lowStockProducts} low stock
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Registered Users</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {stats.totalUsers}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {stats.openTickets} open support tickets
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Category Performance & Inventory
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                        <th className="pb-2.5 font-semibold">Category</th>
                        <th className="pb-2.5 font-semibold text-right">Products</th>
                        <th className="pb-2.5 font-semibold text-right">Units Ordered</th>
                        <th className="pb-2.5 font-semibold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {stats.categoryBreakdown.map((row) => (
                        <tr key={row.category} className="hover:bg-slate-50">
                          <td className="py-2.5 font-medium text-slate-900">{row.category}</td>
                          <td className="py-2.5 text-right text-slate-600">{row.productCount}</td>
                          <td className="py-2.5 text-right text-slate-600">{row.unitsSold}</td>
                          <td className="py-2.5 text-right font-semibold text-slate-900">
                            {formatINR(row.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS CRUD */}
          {activeTab === 'products' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-slate-900">Product Catalog</h2>
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Search products..."
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-full sm:w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                      <th className="pb-2.5 font-semibold">Product</th>
                      <th className="pb-2.5 font-semibold">Category</th>
                      <th className="pb-2.5 font-semibold text-right">Price</th>
                      <th className="pb-2.5 font-semibold text-right">Stock</th>
                      <th className="pb-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {filteredProducts.map((prod) => (
                      <tr key={prod.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-lg object-cover bg-slate-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate max-w-[230px]">
                                {prod.name}
                              </p>
                              <p className="text-xs text-slate-500">{prod.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-slate-600 whitespace-nowrap">{prod.category}</td>
                        <td className="py-3 text-right">
                          <span className="font-semibold text-slate-900">
                            {formatINR(prod.discountedPrice)}
                          </span>
                          <span className="block text-xs text-slate-400 line-through">
                            {formatINR(prod.originalPrice)}
                          </span>
                        </td>
                        <td className="py-3 text-right font-medium text-slate-700">{prod.stock}</td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(prod)}
                              aria-label={`Edit ${prod.name}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id)}
                              aria-label={`Delete ${prod.name}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCategory}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
              >
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="New Category Name"
                  className="sm:col-span-4 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="sm:col-span-6 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Add
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{cat.name}</p>
                      <p className="text-xs text-slate-500">{cat.description}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {cat.productCount || 0} products
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ORDERS */}
          {activeTab === 'orders' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">Customer Orders</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No customer orders placed yet.</p>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div key={ord.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {ord.orderNumber}
                          </span>
                          <span className="text-xs text-slate-500 ml-3">
                            {formatDateTime(ord.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatINR(ord.totalAmount)}
                          </span>
                          <select
                            value={ord.status}
                            onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>Customer: {ord.shipping.fullName} ({ord.shipping.phone})</span>
                        <span>Destination: {ord.shipping.city}, {ord.shipping.state}</span>
                        <span>Payment: {ord.paymentMethod} ({ord.paymentStatus})</span>
                        <span>{ord.items.length} item(s)</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* USERS */}
          {activeTab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">Registered Accounts</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                      <th className="pb-2.5 font-semibold">Name</th>
                      <th className="pb-2.5 font-semibold">Email</th>
                      <th className="pb-2.5 font-semibold">Joined</th>
                      <th className="pb-2.5 font-semibold">Role</th>
                      <th className="pb-2.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 font-medium text-slate-900">{u.name}</td>
                        <td className="py-2.5 text-slate-600">{u.email}</td>
                        <td className="py-2.5 text-slate-500 text-xs">{formatDate(u.createdAt)}</td>
                        <td className="py-2.5">
                          <span
                            className={`text-xs font-semibold ${
                              u.role === 'admin' ? 'text-orange-600' : 'text-slate-700'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {u.id !== user.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleUserRole(u)}
                              className="px-3 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              {u.role === 'admin' ? 'Set Customer' : 'Make Admin'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COUPONS */}
          {activeTab === 'coupons' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCoupon}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3"
              >
                <input
                  type="text"
                  required
                  value={coupCode}
                  onChange={(e) => setCoupCode(e.target.value.toUpperCase())}
                  placeholder="CODE (e.g. SAVE15)"
                  className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase"
                />
                <input
                  type="text"
                  value={coupDesc}
                  onChange={(e) => setCoupDesc(e.target.value)}
                  placeholder="Description"
                  className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <select
                  value={coupType}
                  onChange={(e) => setCoupType(e.target.value as 'percent' | 'flat')}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  value={coupValue}
                  onChange={(e) => setCoupValue(e.target.value)}
                  placeholder="Value"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={coupMin}
                  onChange={(e) => setCoupMin(e.target.value)}
                  placeholder="Min Order ₹"
                  className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="number"
                  min={1}
                  value={coupMax}
                  onChange={(e) => setCoupMax(e.target.value)}
                  placeholder="Max Discount ₹"
                  className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 cursor-pointer"
                >
                  Create Coupon
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {coupons.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono font-bold text-sm text-slate-900">{c.code}</p>
                      <p className="text-xs text-slate-500">
                        {c.description} · Min order {formatINR(c.minOrderAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCoupon(c.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label={`Delete coupon ${c.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SUPPORT TICKETS */}
          {activeTab === 'support' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">Customer Support Tickets</h2>
              {tickets.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No support inquiries yet.</p>
              ) : (
                <div className="space-y-4">
                  {tickets.map((t) => (
                    <div key={t.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {t.referenceNumber}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 ml-2">{t.subject}</span>
                        </div>
                        {t.status === 'Open' ? (
                          <button
                            type="button"
                            onClick={() => handleResolveTicket(t.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Resolved
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">Resolved</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{t.message}</p>
                      <p className="text-xs text-slate-500">
                        From: {t.name} ({t.email}) · {formatDateTime(t.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    required
                    value={prodBrand}
                    onChange={(e) => setProdBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Units</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Original Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={prodOrigPrice}
                    onChange={(e) => setProdOrigPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discounted Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={prodDiscPrice}
                    onChange={(e) => setProdDiscPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Image (Upload or URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <input
                    type="text"
                    required
                    value={prodImage}
                    onChange={(e) => setProdImage(e.target.value)}
                    placeholder="https://... or /uploads/..."
                    className="flex-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                    <Upload className="w-4 h-4" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodFeatured}
                    onChange={(e) => setProdFeatured(e.target.checked)}
                    className="rounded border-slate-300 text-orange-600"
                  />
                  Featured Product
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodBestSeller}
                    onChange={(e) => setProdBestSeller(e.target.checked)}
                    className="rounded border-slate-300 text-orange-600"
                  />
                  Best Seller
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodNewArrival}
                    onChange={(e) => setProdNewArrival(e.target.checked)}
                    className="rounded border-slate-300 text-orange-600"
                  />
                  New Arrival
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="px-5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingProd ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

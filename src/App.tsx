import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView, OrderConfirmedView } from './components/CheckoutView';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { SupportView } from './components/SupportView';
import { TrackOrderView } from './components/TrackOrderView';
import { api, setAuthToken } from './lib/api';
import type { AppView, CartItem, Category, Coupon, Order, Product, User } from './types';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [user, setUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Filters & Navigation Context
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('popularity');
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [trackOrderNumber, setTrackOrderNumber] = useState('');
  const [homeTab, setHomeTab] = useState<'bestseller' | 'new' | 'deals'>('bestseller');

  // Cart & Coupon State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);

  // Auth Modal & Feedback Toast
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const loadBaseCatalog = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get<{ categories: Category[] }>('/api/categories'),
        api.get<{ products: Product[] }>('/api/products?sort=popularity'),
      ]);
      setCategories(catRes.categories);
      setAllProducts(prodRes.products);
    } catch {
      // Initial load handled smoothly
    }
  }, []);

  useEffect(() => {
    loadBaseCatalog();
  }, [loadBaseCatalog]);

  const fetchFilteredCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (selectedCategory !== 'All') params.set('category', selectedCategory);
      if (sortBy) params.set('sort', sortBy);
      if (minRating > 0) params.set('minRating', String(minRating));
      if (maxPrice > 0) params.set('maxPrice', String(maxPrice));

      const res = await api.get<{ products: Product[] }>(`/api/products?${params.toString()}`);
      setCatalogProducts(res.products);
    } catch {
      setCatalogProducts([]);
    } finally {
      setLoadingCatalog(false);
    }
  }, [searchQuery, selectedCategory, sortBy, minRating, maxPrice]);

  useEffect(() => {
    fetchFilteredCatalog();
  }, [fetchFilteredCatalog]);

  const navigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCategory = (catName: string) => {
    setSelectedCategory(catName);
    setSearchQuery('');
    navigate('catalog');
  };

  const handleSearchSubmit = (q: string) => {
    setSearchQuery(q);
    navigate('catalog');
  };

  const handleOpenProduct = (product: Product) => {
    setActiveProductId(product.id);
    navigate('product');
  };

  const handleAddToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + qty) }
            : item
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
    showToast(`Added "${product.name}" to your cart`);
  };

  const handleBuyNow = (product: Product, qty = 1) => {
    handleAddToCart(product, qty);
    setCartOpen(false);
    navigate('checkout');
  };

  const handleUpdateQty = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity } : item))
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      setAuthModalTab('login');
      setAuthModalOpen(true);
      showToast('Sign in to save items to your wishlist');
      return;
    }
    try {
      const res = await api.post<{ user: User; wishlisted: boolean }>('/api/wishlist/toggle', {
        productId,
      });
      setUser(res.user);
      showToast(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    navigate('home');
    showToast('Signed out');
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const featuredProducts = allProducts.filter((p) => p.isFeatured).slice(0, 4);
  const tabbedHomeProducts = allProducts
    .filter((p) => {
      if (homeTab === 'bestseller') return p.isBestSeller;
      if (homeTab === 'new') return p.isNewArrival;
      return p.discountPercentage >= 30;
    })
    .slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        user={user}
        cartCount={cartCount}
        searchQuery={searchQuery}
        activeView={view}
        onNavigate={navigate}
        onSearchSubmit={handleSearchSubmit}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={(tab) => {
          setAuthModalTab(tab);
          setAuthModalOpen(true);
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 text-xs font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="flex-1">
        {/* ========================================== */}
        {/* HOMEPAGE                                   */}
        {/* ========================================== */}
        {view === 'home' && (
          <div className="space-y-14 pb-16">
            {/* Hero Section */}
            <section className="bg-slate-900 text-white">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <p className="text-xs font-semibold tracking-wider text-orange-400 uppercase">
                    POORVIK MART · Your Shopping, Your Choice.
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.12] text-balance">
                    Flagship tech, everyday fashion & home essentials in one place.
                  </h1>
                  <p className="text-slate-300 text-[15px] sm:text-base max-w-xl leading-relaxed">
                    Shop verified electronics, 5G smartphones, seasonal apparel, kitchen appliances, and daily pantry staples with fast doorstep delivery and secure UPI or Cash on Delivery checkout.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleOpenCategory('All')}
                      className="px-6 py-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Explore All Products</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHomeTab('deals');
                        document.getElementById('home-curated-tabs')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-5 py-3 rounded-lg border border-slate-700 hover:border-orange-500 text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Special Offers (Up to 40% Off)
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
                    <img
                      src="/src/assets/images/hero_poorvik_mart_1797570210335.jpg"
                      alt="POORVIK MART flagship electronics showcase"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Category Navigation Strip (All 9 Categories) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">Shop by Category</h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Explore 9 curated departments across electronics, fashion, home, and daily essentials.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenCategory('All')}
                  className="text-sm font-semibold text-orange-600 hover:text-orange-700 whitespace-nowrap cursor-pointer"
                >
                  View Catalog →
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleOpenCategory(cat.name)}
                    className="group text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-4 transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-slate-900 group-hover:text-orange-600 transition-colors">
                      {cat.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">{cat.description}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* Featured Products */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">Featured Products</h2>
                  <p className="text-sm text-slate-600 mt-0.5">Handpicked top-rated picks across our storefront.</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenCategory('All')}
                  className="text-sm font-semibold text-orange-600 hover:text-orange-700 whitespace-nowrap cursor-pointer"
                >
                  See all →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={Boolean(user?.wishlist.includes(product.id))}
                    onOpenProduct={handleOpenProduct}
                    onAddToCart={(p) => handleAddToCart(p, 1)}
                    onBuyNow={(p) => handleBuyNow(p, 1)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* Best Sellers / New Arrivals / Special Deals Tabs */}
            <section id="home-curated-tabs" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Trending at POORVIK MART
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Switch between customer favorites, latest launches, and seasonal savings.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
                  {[
                    { id: 'bestseller' as const, label: 'Best Sellers' },
                    { id: 'new' as const, label: 'New Arrivals' },
                    { id: 'deals' as const, label: 'Special Offers' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHomeTab(t.id)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        homeTab === t.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {tabbedHomeProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={Boolean(user?.wishlist.includes(product.id))}
                    onOpenProduct={handleOpenProduct}
                    onAddToCart={(p) => handleAddToCart(p, 1)}
                    onBuyNow={(p) => handleBuyNow(p, 1)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* Promotional Coupon Banner & Store Guarantees */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
              <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-orange-400">FESTIVE SAVINGS</p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold">
                    Save flat ₹500 on orders above ₹2,999 with code FESTIVE500
                  </h2>
                  <p className="text-sm text-slate-300">
                    Or apply code WELCOME10 at checkout for 10% instant savings on your first order.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenCategory('All')}
                  className="px-6 py-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Shop Deals Now
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: Truck,
                    title: 'Free Express Delivery',
                    desc: 'Complimentary shipping on all orders ₹999 and above.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Secure Payments',
                    desc: 'UPI, Cards, NetBanking & Cash on Delivery supported.',
                  },
                  {
                    icon: RotateCcw,
                    title: '7-Day Easy Replacement',
                    desc: 'Hassle-free doorstep pickup for eligible items.',
                  },
                  {
                    icon: Headphones,
                    title: 'Dedicated Care Desk',
                    desc: 'Responsive order tracking and customer support.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3.5"
                    >
                      <Icon className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                        <p className="text-xs text-slate-600 mt-1">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ========================================== */}
        {/* CATALOG / PRODUCT / CART / OTHER VIEWS     */}
        {/* ========================================== */}
        {view === 'catalog' && (
          <CatalogView
            products={catalogProducts}
            categories={categories}
            user={user}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            sortBy={sortBy}
            minRating={minRating}
            maxPrice={maxPrice}
            loading={loadingCatalog}
            onCategoryChange={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onSortChange={setSortBy}
            onMinRatingChange={setMinRating}
            onMaxPriceChange={setMaxPrice}
            onClearFilters={() => {
              setSelectedCategory('All');
              setSearchQuery('');
              setSortBy('popularity');
              setMinRating(0);
              setMaxPrice(0);
            }}
            onOpenProduct={handleOpenProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onBuyNow={(p) => handleBuyNow(p, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'product' && activeProductId && (
          <ProductDetailView
            productId={activeProductId}
            user={user}
            onBack={() => navigate('catalog')}
            onOpenProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onRequireAuth={() => {
              setAuthModalTab('login');
              setAuthModalOpen(true);
            }}
          />
        )}

        {view === 'checkout' && (
          <CheckoutView
            items={cart}
            user={user}
            appliedCoupon={appliedCoupon}
            couponDiscount={couponDiscount}
            onBackToShop={() => navigate('catalog')}
            onRequireAuth={() => {
              setAuthModalTab('login');
              setAuthModalOpen(true);
            }}
            onOrderConfirmed={(order) => {
              setConfirmedOrder(order);
              setCart([]);
              setAppliedCoupon(null);
              setCouponDiscount(0);
              loadBaseCatalog();
              navigate('order-confirmed');
            }}
          />
        )}

        {view === 'order-confirmed' && confirmedOrder && (
          <OrderConfirmedView
            order={confirmedOrder}
            onTrackOrder={(num) => {
              setTrackOrderNumber(num);
              navigate('track-order');
            }}
            onContinueShopping={() => navigate('home')}
          />
        )}

        {view === 'account' && (
          <AccountView
            user={user}
            allProducts={allProducts}
            onUserUpdated={setUser}
            onLogout={handleLogout}
            onOpenAuth={() => {
              setAuthModalTab('login');
              setAuthModalOpen(true);
            }}
            onOpenProduct={handleOpenProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onBuyNow={(p) => handleBuyNow(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onTrackOrder={(num) => {
              setTrackOrderNumber(num);
              navigate('track-order');
            }}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {view === 'track-order' && <TrackOrderView initialOrderNumber={trackOrderNumber} />}

        {view === 'support' && <SupportView user={user} />}

        {view === 'admin' && (
          <AdminDashboard
            user={user}
            onUserUpdated={setUser}
            onCatalogChanged={() => {
              loadBaseCatalog();
              fetchFilteredCatalog();
            }}
          />
        )}
      </main>

      {/* Storefront Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <p className="font-display text-lg font-bold text-white">
              POORVIK <span className="text-orange-500">MART</span>
            </p>
            <p className="text-xs text-slate-400">Your Shopping, Your Choice.</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Curated online marketplace for electronics, mobile devices, fashion, kitchen appliances, groceries, beauty, and fitness essentials.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="text-sm font-semibold text-white">Top Categories</p>
            <ul className="space-y-1.5">
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenCategory(cat.name)}
                    className="hover:text-orange-400 transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="text-sm font-semibold text-white">Customer Services</p>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => navigate('track-order')} className="hover:text-orange-400 cursor-pointer">
                  Track Your Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('account')} className="hover:text-orange-400 cursor-pointer">
                  My Account & Wishlist
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('support')} className="hover:text-orange-400 cursor-pointer">
                  Contact & Support
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('admin')} className="hover:text-orange-400 cursor-pointer">
                  Store Admin Portal
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="text-sm font-semibold text-white">Connect With Us</p>
            <p className="text-slate-400">support@poorvikmart.com</p>
            <p className="text-slate-400 font-mono">+91 1800-202-4900</p>
            <p className="text-slate-400">Indiranagar, Bengaluru 560038</p>
            <div className="flex items-center gap-4 pt-1 text-slate-400">
              <button type="button" onClick={() => navigate('support')} className="hover:text-orange-400 cursor-pointer">
                Instagram
              </button>
              <button type="button" onClick={() => navigate('support')} className="hover:text-orange-400 cursor-pointer">
                X / Twitter
              </button>
              <button type="button" onClick={() => navigate('support')} className="hover:text-orange-400 cursor-pointer">
                LinkedIn
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800 py-4 px-4 sm:px-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>© {new Date().getFullYear()} POORVIK MART. All rights reserved.</p>
            <p>Payments secured with Razorpay Test Gateway & UPI</p>
          </div>
        </div>
      </footer>

      {/* Cart Drawer & Auth Modal */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        appliedCoupon={appliedCoupon}
        couponDiscount={couponDiscount}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyCoupon={(c, d) => {
          setAppliedCoupon(c);
          setCouponDiscount(d);
        }}
        onProceedToCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      <AuthModal
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          showToast(`Welcome, ${loggedInUser.name}`);
        }}
      />
    </div>
  );
}

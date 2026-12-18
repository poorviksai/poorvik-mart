import { useState } from 'react';
import type { FormEvent } from 'react';
import { Menu, Search, ShoppingCart, User as UserIcon, X } from 'lucide-react';
import type { AppView, User } from '../types';

interface HeaderProps {
  user: User | null;
  cartCount: number;
  searchQuery: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onSearchSubmit: (query: string) => void;
  onOpenCart: () => void;
  onOpenAuth: (tab: 'login' | 'register') => void;
}

export function Header({
  user,
  cartCount,
  searchQuery,
  activeView,
  onNavigate,
  onSearchSubmit,
  onOpenCart,
  onOpenAuth,
}: HeaderProps) {
  const [promoVisible, setPromoVisible] = useState(true);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(localSearch.trim());
    setMobileMenuOpen(false);
  };

  return (
    <div className="w-full">
      {/* Slim non-sticky promotional announcement bar (<= 36px) */}
      {promoVisible && (
        <div className="bg-orange-600 text-white text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <p className="truncate font-medium">
              Free delivery on orders above ₹999 · Use code <span className="font-mono font-semibold">WELCOME10</span> for 10% off
            </p>
            <button
              type="button"
              onClick={() => setPromoVisible(false)}
              aria-label="Dismiss announcement"
              className="text-white/90 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Sticky Dark-Blue Navigation Header */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-display text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <span className="text-white">POORVIK</span>
              <span className="text-orange-500">MART</span>
            </button>
          </div>

          {/* Search Bar (Desktop & Tablet) */}
          <form onSubmit={handleSubmit} className="hidden md:flex flex-1 max-w-xl items-center">
            <div className="relative w-full flex">
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search electronics, smartphones, fashion, appliances..."
                aria-label="Search products"
                className="w-full h-10 pl-4 pr-11 rounded-l-lg bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="h-10 px-4 rounded-r-lg bg-orange-600 hover:bg-orange-700 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className={`hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'catalog' ? 'text-orange-400' : ''
              }`}
            >
              Shop All
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className={`hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'track-order' ? 'text-orange-400' : ''
              }`}
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => onNavigate('support')}
              className={`hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'support' ? 'text-orange-400' : ''
              }`}
            >
              Support
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'admin' ? 'text-orange-400' : ''
              }`}
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: Account & Cart Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-orange-400" />
                <span className="max-w-[90px] sm:max-w-[120px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="hidden sm:inline-flex px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border border-slate-700 text-slate-100 hover:border-orange-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Register
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping cart with ${cartCount} items`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="tabular-nums font-mono bg-slate-900/30 px-1.5 py-0.5 rounded text-xs">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-slate-900 border-t border-slate-800 px-4 py-4 space-y-3">
            <form onSubmit={handleSubmit} className="flex md:hidden">
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full h-10 pl-3 pr-3 rounded-l-lg bg-white text-slate-900 text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-r-lg bg-orange-600 text-white flex items-center justify-center shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={() => {
                  onNavigate('catalog');
                  setMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-slate-800"
              >
                Shop All
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('track-order');
                  setMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-slate-800"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('support');
                  setMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-slate-800"
              >
                Customer Support
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('admin');
                  setMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-slate-800"
              >
                Admin Panel
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth('register');
                    setMobileMenuOpen(false);
                  }}
                  className="text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-orange-400"
                >
                  Create Account
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

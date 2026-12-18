import { SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product, User } from '../types';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  user: User | null;
  selectedCategory: string;
  searchQuery: string;
  sortBy: string;
  minRating: number;
  maxPrice: number;
  loading: boolean;
  onCategoryChange: (category: string) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: string) => void;
  onMinRatingChange: (rating: number) => void;
  onMaxPriceChange: (price: number) => void;
  onClearFilters: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function CatalogView({
  products,
  categories,
  user,
  selectedCategory,
  searchQuery,
  sortBy,
  minRating,
  maxPrice,
  loading,
  onCategoryChange,
  onSearchChange,
  onSortChange,
  onMinRatingChange,
  onMaxPriceChange,
  onClearFilters,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
}: CatalogViewProps) {
  const hasFilters =
    selectedCategory !== 'All' || searchQuery !== '' || minRating > 0 || maxPrice > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {selectedCategory === 'All' ? 'All Products' : selectedCategory}
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            Showing {products.length} {products.length === 1 ? 'product' : 'products'}
            {searchQuery ? ` for "${searchQuery}"` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          )}
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="popularity">Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Biggest Discount</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <SlidersHorizontal className="w-4 h-4 text-orange-600" />
              <span>Filter Catalog</span>
            </div>

            {/* Search Filter */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Keyword</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Filter by brand or name..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {/* Category Filter */}
            <div>
              <h2 className="text-xs font-semibold text-slate-700 mb-2">Categories</h2>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onCategoryChange('All')}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors cursor-pointer ${
                    selectedCategory === 'All'
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.name)}
                    className={`w-full flex items-center justify-between text-left px-3 py-1.5 rounded-lg text-sm transition-colors cursor-pointer ${
                      selectedCategory === cat.name
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    {typeof cat.productCount === 'number' && (
                      <span className="text-xs opacity-70 tabular-nums ml-2">{cat.productCount}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Max Price Filter */}
            <div>
              <h2 className="text-xs font-semibold text-slate-700 mb-2">Price Ceiling</h2>
              <div className="space-y-1.5">
                {[
                  { label: 'Any Price', value: 0 },
                  { label: 'Under ₹2,500', value: 2500 },
                  { label: 'Under ₹5,000', value: 5000 },
                  { label: 'Under ₹15,000', value: 15000 },
                  { label: 'Under ₹25,000', value: 25000 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onMaxPriceChange(opt.value)}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors cursor-pointer ${
                      maxPrice === opt.value
                        ? 'bg-orange-50 text-orange-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Rating Filter */}
            <div>
              <h2 className="text-xs font-semibold text-slate-700 mb-2">Customer Rating</h2>
              <div className="space-y-1.5">
                {[
                  { label: 'All Ratings', value: 0 },
                  { label: '4.5 ★ & above', value: 4.5 },
                  { label: '4.0 ★ & above', value: 4.0 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onMinRatingChange(opt.value)}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors cursor-pointer ${
                      minRating === opt.value
                        ? 'bg-orange-50 text-orange-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
              <p className="text-lg font-semibold text-slate-900">No matching products found</p>
              <p className="text-sm text-slate-600">
                Try removing a filter or searching with another keyword.
              </p>
              <button
                type="button"
                onClick={onClearFilters}
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={Boolean(user?.wishlist.includes(product.id))}
                  onOpenProduct={onOpenProduct}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

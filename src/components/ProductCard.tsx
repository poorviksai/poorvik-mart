import { useState } from 'react';
import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import type { Product } from '../types';
import { formatINR } from '../lib/format';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* 4:3 Studio Product Stage */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {!imgError ? (
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            onClick={() => onOpenProduct(product)}
            className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpenProduct(product)}
            className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 text-center"
          >
            <ShoppingBag className="w-8 h-8 mb-2 text-slate-400" />
            <span className="text-xs font-medium line-clamp-2">{product.name}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center bg-white/95 border border-slate-200 transition-colors cursor-pointer ${
            isWishlisted ? 'text-orange-600' : 'text-slate-500 hover:text-orange-600'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-orange-600' : ''}`} />
        </button>
      </div>

      {/* Product Body */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          {/* Unboxed clean metadata */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1 truncate">
            <span className="font-medium text-slate-600">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.category}</span>
          </div>

          <h3 className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2 mb-1.5">
            <button
              type="button"
              onClick={() => onOpenProduct(product)}
              className="text-left hover:text-orange-600 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          {/* Rating */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-500 tabular-nums">
              {product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'}
            </span>
            {product.stock <= 5 && product.stock > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-orange-600 font-medium">Only {product.stock} left</span>
              </>
            )}
            {product.stock === 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-red-600 font-medium">Out of stock</span>
              </>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          {/* Pricing row */}
          <div className="flex items-baseline gap-2 mb-3 tabular-nums">
            <span className="text-lg font-bold text-slate-900">
              {formatINR(product.discountedPrice)}
            </span>
            {product.originalPrice > product.discountedPrice && (
              <>
                <span className="text-xs text-slate-400 line-through">
                  {formatINR(product.originalPrice)}
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  {product.discountPercentage}% off
                </span>
              </>
            )}
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => onAddToCart(product)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              Add to Cart
            </button>
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => onBuyNow(product)}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

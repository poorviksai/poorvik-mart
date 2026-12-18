import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';
import type { Product, Review, User } from '../types';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  productId: string;
  user: User | null;
  onBack: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onRequireAuth: () => void;
}

export function ProductDetailView({
  productId,
  user,
  onBack,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onRequireAuth,
}: ProductDetailViewProps) {
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [imgError, setImgError] = useState(false);

  // Review form state
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setQuantity(1);
    setImgError(false);

    api
      .get<{ product: Product; reviews: Review[]; relatedProducts: Product[] }>(`/api/products/${productId}`)
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setReviews(data.reviews);
        setRelated(data.relatedProducts);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!product) return;
    setSubmittingReview(true);
    setReviewNotice('');
    try {
      const res = await api.post<{ review: Review; product: Product; reviews: Review[] }>(
        `/api/products/${product.id}/reviews`,
        { rating, title, comment }
      );
      setProduct(res.product);
      setReviews(res.reviews);
      setTitle('');
      setComment('');
      setRating(5);
      setReviewNotice('Thank you! Your review has been published.');
    } catch (err) {
      setReviewNotice((err as Error).message);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="animate-pulse grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="aspect-[4/3] bg-slate-200 rounded-xl" />
          <div className="space-y-4">
            <div className="h-6 w-40 bg-slate-200 rounded" />
            <div className="h-10 w-3/4 bg-slate-200 rounded" />
            <div className="h-24 w-full bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-slate-700 mb-4">{error || 'Product not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const isWishlisted = Boolean(user?.wishlist.includes(product.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-14">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to products
        </button>

        {/* Contiguous Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Sticky Gallery Left */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="aspect-[4/3] bg-slate-100">
              {!imgError ? (
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                  <ShoppingBag className="w-12 h-12 mb-2" />
                  <span className="text-sm">{product.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Purchase Details Right */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-semibold text-slate-700">{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{product.category}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight mb-3">
                {product.name}
              </h1>
              <div className="flex items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {product.rating.toFixed(1)}
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600 tabular-nums">{product.reviewCount} verified reviews</span>
                <span className="text-slate-300">|</span>
                <span className={product.stock > 0 ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                  {product.stock > 0 ? `In Stock (${product.stock} units)` : 'Out of Stock'}
                </span>
              </div>
            </div>

            <div className="py-4 border-y border-slate-200">
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-bold text-slate-900">
                  {formatINR(product.discountedPrice)}
                </span>
                {product.originalPrice > product.discountedPrice && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatINR(product.originalPrice)}
                    </span>
                    <span className="text-sm font-semibold text-emerald-700">
                      Save {product.discountPercentage}% ({formatINR(product.originalPrice - product.discountedPrice)})
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">Inclusive of all taxes. Free delivery on orders above ₹999.</p>
            </div>

            <p className="text-slate-700 leading-relaxed text-[15px]">{product.description}</p>

            {/* Quantity & Primary Purchase CTAs */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-slate-700">Quantity</span>
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    aria-label="Increase quantity"
                    className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={() => onAddToCart(product, quantity)}
                  className="flex-1 min-w-[160px] py-3 px-5 rounded-lg border-2 border-slate-900 text-slate-900 font-semibold text-sm hover:bg-slate-900 hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
                >
                  Add to Cart
                </button>
                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={() => onBuyNow(product, quantity)}
                  className="flex-1 min-w-[160px] py-3 px-5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  Buy Now
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className={`py-3 px-4 rounded-lg border transition-colors cursor-pointer ${
                    isWishlisted
                      ? 'border-orange-600 text-orange-600 bg-orange-50'
                      : 'border-slate-300 text-slate-700 hover:border-slate-900'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-orange-600' : ''}`} />
                </button>
              </div>
            </div>

            {/* Store Trust Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-100 text-xs text-slate-700">
                <Truck className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Express 2–4 day delivery</span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-100 text-xs text-slate-700">
                <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                <span>100% genuine warranty</span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-100 text-xs text-slate-700">
                <Check className="w-4 h-4 text-orange-600 shrink-0" />
                <span>7-day easy replacement</span>
              </div>
            </div>

            {/* Specifications Table */}
            {Object.keys(product.specifications || {}).length > 0 && (
              <div className="pt-4">
                <h2 className="font-display text-lg font-semibold text-slate-900 mb-3">
                  Key Specifications
                </h2>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-sm">
                    <tbody>
                      {Object.entries(product.specifications).map(([key, val], idx) => (
                        <tr key={key} className={idx > 0 ? 'border-t border-slate-100' : ''}>
                          <td className="px-4 py-2.5 font-medium text-slate-500 w-2/5 bg-slate-50">
                            {key}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews & Rating Form */}
      <section className="pt-8 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Write a Customer Review</h2>
          <p className="text-sm text-slate-600">
            Share your experience with this product to help other shoppers on POORVIK MART.
          </p>
          <form onSubmit={handleReviewSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize your experience"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Review</label>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What did you like or dislike?"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            {reviewNotice && <p className="text-xs font-medium text-orange-700">{reviewNotice}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No reviews yet. Be the first to review this product.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <article key={rev.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{rev.userName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs text-slate-500">{formatDate(rev.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{rev.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Product Recommendations */}
      {related.length > 0 && (
        <section className="pt-8 border-t border-slate-200 space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900">Related Recommendations</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={Boolean(user?.wishlist.includes(item.id))}
                onOpenProduct={onOpenProduct}
                onAddToCart={(p) => onAddToCart(p, 1)}
                onBuyNow={(p) => onBuyNow(p, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

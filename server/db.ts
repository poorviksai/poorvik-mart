import fs from 'node:fs';
import path from 'node:path';
import mongoose, { Schema } from 'mongoose';
import { SEED_CATEGORIES, SEED_COUPONS, SEED_PRODUCTS, SEED_REVIEWS } from './seed.ts';
import type {
  Category,
  Coupon,
  Order,
  OrderStatus,
  Product,
  Review,
  SupportTicket,
  UserRecord,
  UserRole,
} from './types.ts';

interface StoreData {
  users: UserRecord[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
  orders: Order[];
  coupons: Coupon[];
  supportTickets: SupportTicket[];
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

// Mongoose Models (used when MONGODB_URI is provided)
const UserSchema = new Schema<UserRecord>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    phone: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    addresses: { type: Schema.Types.Mixed, default: [] },
    wishlist: { type: [String], default: [] },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const CategorySchema = new Schema<Category>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
  },
  { versionKey: false }
);

const ProductSchema = new Schema<Product>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    brand: { type: String, default: 'POORVIK MART' },
    category: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    gallery: { type: [String], default: [] },
    originalPrice: { type: Number, required: true },
    discountedPrice: { type: Number, required: true },
    discountPercentage: { type: Number, default: 0 },
    rating: { type: Number, default: 4.5 },
    reviewCount: { type: Number, default: 0 },
    stock: { type: Number, default: 25 },
    soldCount: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    specifications: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const ReviewSchema = new Schema<Review>(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true },
    title: { type: String, required: true },
    comment: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const OrderSchema = new Schema<Order>(
  {
    id: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    customerEmail: { type: String, required: true },
    items: { type: Schema.Types.Mixed, required: true },
    shipping: { type: Schema.Types.Mixed, required: true },
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    deliveryCharge: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, required: true },
    paymentId: { type: String, default: null },
    gatewayOrderId: { type: String, default: null },
    status: { type: String, required: true },
    timeline: { type: Schema.Types.Mixed, default: [] },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const CouponSchema = new Schema<Coupon>(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    discountType: { type: String, enum: ['percent', 'flat'], required: true },
    value: { type: Number, required: true },
    minOrderAmount: { type: Number, default: 0 },
    maxDiscountAmount: { type: Number, default: 1000 },
    active: { type: Boolean, default: true },
  },
  { versionKey: false }
);

const SupportTicketSchema = new Schema<SupportTicket>(
  {
    id: { type: String, required: true, unique: true },
    referenceNumber: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    orderNumber: { type: String, default: null },
    status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const UserModel = mongoose.models.User || mongoose.model<UserRecord>('User', UserSchema);
const CategoryModel = mongoose.models.Category || mongoose.model<Category>('Category', CategorySchema);
const ProductModel = mongoose.models.Product || mongoose.model<Product>('Product', ProductSchema);
const ReviewModel = mongoose.models.Review || mongoose.model<Review>('Review', ReviewSchema);
const OrderModel = mongoose.models.Order || mongoose.model<Order>('Order', OrderSchema);
const CouponModel = mongoose.models.Coupon || mongoose.model<Coupon>('Coupon', CouponSchema);
const SupportTicketModel =
  mongoose.models.SupportTicket || mongoose.model<SupportTicket>('SupportTicket', SupportTicketSchema);

let useMongo = false;
let localStore: StoreData = {
  users: [],
  categories: [],
  products: [],
  reviews: [],
  orders: [],
  coupons: [],
  supportTickets: [],
};

function persistLocalStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(localStore, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function loadLocalStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      localStore = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : [...SEED_CATEGORIES],
        products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : [...SEED_PRODUCTS],
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [...SEED_REVIEWS],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        coupons: Array.isArray(parsed.coupons) && parsed.coupons.length > 0 ? parsed.coupons : [...SEED_COUPONS],
        supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
      };
      persistLocalStore();
      return;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }

  localStore = {
    users: [],
    categories: [...SEED_CATEGORIES],
    products: [...SEED_PRODUCTS],
    reviews: [...SEED_REVIEWS],
    orders: [],
    coupons: [...SEED_COUPONS],
    supportTickets: [],
  };
  persistLocalStore();
}

export async function initDatabase(): Promise<{ engine: 'mongodb' | 'local-store' }> {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      useMongo = true;
      const categoryCount = await CategoryModel.countDocuments();
      if (categoryCount === 0) {
        await CategoryModel.insertMany(SEED_CATEGORIES);
      }
      const productCount = await ProductModel.countDocuments();
      if (productCount === 0) {
        await ProductModel.insertMany(SEED_PRODUCTS);
      }
      const reviewCount = await ReviewModel.countDocuments();
      if (reviewCount === 0) {
        await ReviewModel.insertMany(SEED_REVIEWS);
      }
      const couponCount = await CouponModel.countDocuments();
      if (couponCount === 0) {
        await CouponModel.insertMany(SEED_COUPONS);
      }
      console.log('[DB] Connected to MongoDB');
      return { engine: 'mongodb' };
    } catch (err) {
      console.warn('[DB] MongoDB connection failed, falling back to local persistent store:', (err as Error).message);
      useMongo = false;
    }
  }
  loadLocalStore();
  console.log('[DB] Initialized local persistent store at server/data/store.json');
  return { engine: 'local-store' };
}

function stripMongoId<T>(doc: T | null): T | null {
  if (!doc) return null;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

export const db = {
  // USERS
  async hasAnyAdmin(): Promise<boolean> {
    if (useMongo) {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    return localStore.users.some((u) => u.role === 'admin');
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.toLowerCase().trim();
    if (useMongo) {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return stripMongoId(doc as UserRecord | null);
    }
    return localStore.users.find((u) => u.email.toLowerCase() === normalized) || null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (useMongo) {
      const doc = await UserModel.findOne({ id }).lean();
      return stripMongoId(doc as UserRecord | null);
    }
    return localStore.users.find((u) => u.id === id) || null;
  },

  async createUser(user: UserRecord): Promise<UserRecord> {
    if (useMongo) {
      await UserModel.create(user);
      return user;
    }
    localStore.users.push(user);
    persistLocalStore();
    return user;
  },

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    if (useMongo) {
      const updated = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return stripMongoId(updated as UserRecord | null);
    }
    const idx = localStore.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    localStore.users[idx] = { ...localStore.users[idx], ...patch };
    persistLocalStore();
    return localStore.users[idx];
  },

  async listUsers(): Promise<UserRecord[]> {
    if (useMongo) {
      const docs = await UserModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as UserRecord)!);
    }
    return [...localStore.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateUserRole(id: string, role: UserRole): Promise<UserRecord | null> {
    return this.updateUser(id, { role });
  },

  // CATEGORIES
  async listCategories(): Promise<Category[]> {
    const products = await this.listProducts();
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    }
    if (useMongo) {
      const docs = await CategoryModel.find({}).lean();
      return docs.map((d) => {
        const c = stripMongoId(d as Category)!;
        return { ...c, productCount: counts.get(c.name) || 0 };
      });
    }
    return localStore.categories.map((c) => ({ ...c, productCount: counts.get(c.name) || 0 }));
  },

  async createCategory(cat: Category): Promise<Category> {
    if (useMongo) {
      await CategoryModel.create(cat);
      return cat;
    }
    localStore.categories.push(cat);
    persistLocalStore();
    return cat;
  },

  async deleteCategory(id: string): Promise<boolean> {
    if (useMongo) {
      const res = await CategoryModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const before = localStore.categories.length;
    localStore.categories = localStore.categories.filter((c) => c.id !== id);
    if (localStore.categories.length !== before) {
      persistLocalStore();
      return true;
    }
    return false;
  },

  // PRODUCTS
  async listProducts(): Promise<Product[]> {
    if (useMongo) {
      const docs = await ProductModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as Product)!);
    }
    return [...localStore.products].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findProductById(id: string): Promise<Product | null> {
    if (useMongo) {
      const doc = await ProductModel.findOne({ id }).lean();
      return stripMongoId(doc as Product | null);
    }
    return localStore.products.find((p) => p.id === id) || null;
  },

  async createProduct(product: Product): Promise<Product> {
    if (useMongo) {
      await ProductModel.create(product);
      return product;
    }
    localStore.products.unshift(product);
    persistLocalStore();
    return product;
  },

  async updateProduct(id: string, patch: Partial<Product>): Promise<Product | null> {
    if (useMongo) {
      const doc = await ProductModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return stripMongoId(doc as Product | null);
    }
    const idx = localStore.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    localStore.products[idx] = { ...localStore.products[idx], ...patch };
    persistLocalStore();
    return localStore.products[idx];
  },

  async deleteProduct(id: string): Promise<boolean> {
    if (useMongo) {
      const res = await ProductModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const before = localStore.products.length;
    localStore.products = localStore.products.filter((p) => p.id !== id);
    if (localStore.products.length !== before) {
      persistLocalStore();
      return true;
    }
    return false;
  },

  // REVIEWS
  async listReviewsForProduct(productId: string): Promise<Review[]> {
    if (useMongo) {
      const docs = await ReviewModel.find({ productId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as Review)!);
    }
    return localStore.reviews
      .filter((r) => r.productId === productId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async addReview(review: Review): Promise<Review> {
    if (useMongo) {
      await ReviewModel.create(review);
    } else {
      localStore.reviews.unshift(review);
      persistLocalStore();
    }
    const all = await this.listReviewsForProduct(review.productId);
    const avg = all.reduce((acc, r) => acc + r.rating, 0) / Math.max(all.length, 1);
    await this.updateProduct(review.productId, {
      rating: Number(avg.toFixed(1)),
      reviewCount: all.length,
    });
    return review;
  },

  // COUPONS
  async listCoupons(): Promise<Coupon[]> {
    if (useMongo) {
      const docs = await CouponModel.find({}).lean();
      return docs.map((d) => stripMongoId(d as Coupon)!);
    }
    return [...localStore.coupons];
  },

  async findCouponByCode(code: string): Promise<Coupon | null> {
    const normalized = code.toUpperCase().trim();
    if (useMongo) {
      const doc = await CouponModel.findOne({ code: normalized }).lean();
      return stripMongoId(doc as Coupon | null);
    }
    return localStore.coupons.find((c) => c.code.toUpperCase() === normalized) || null;
  },

  async createCoupon(coupon: Coupon): Promise<Coupon> {
    if (useMongo) {
      await CouponModel.create(coupon);
      return coupon;
    }
    localStore.coupons.push(coupon);
    persistLocalStore();
    return coupon;
  },

  async deleteCoupon(id: string): Promise<boolean> {
    if (useMongo) {
      const res = await CouponModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const before = localStore.coupons.length;
    localStore.coupons = localStore.coupons.filter((c) => c.id !== id);
    if (localStore.coupons.length !== before) {
      persistLocalStore();
      return true;
    }
    return false;
  },

  // ORDERS
  async createOrder(order: Order): Promise<Order> {
    if (useMongo) {
      await OrderModel.create(order);
      return order;
    }
    localStore.orders.unshift(order);
    persistLocalStore();
    return order;
  },

  async listOrdersByUser(userId: string): Promise<Order[]> {
    if (useMongo) {
      const docs = await OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as Order)!);
    }
    return localStore.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listAllOrders(): Promise<Order[]> {
    if (useMongo) {
      const docs = await OrderModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as Order)!);
    }
    return [...localStore.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findOrderById(id: string): Promise<Order | null> {
    if (useMongo) {
      const doc = await OrderModel.findOne({ id }).lean();
      return stripMongoId(doc as Order | null);
    }
    return localStore.orders.find((o) => o.id === id) || null;
  },

  async findOrderByNumber(orderNumber: string): Promise<Order | null> {
    const norm = orderNumber.toUpperCase().trim();
    if (useMongo) {
      const doc = await OrderModel.findOne({ orderNumber: norm }).lean();
      return stripMongoId(doc as Order | null);
    }
    return localStore.orders.find((o) => o.orderNumber.toUpperCase() === norm) || null;
  },

  async updateOrderStatus(id: string, status: OrderStatus, note: string): Promise<Order | null> {
    const existing = await this.findOrderById(id);
    if (!existing) return null;
    const nextTimeline = [
      ...existing.timeline,
      { status, timestamp: new Date().toISOString(), note },
    ];
    const nextPaymentStatus =
      status === 'Delivered' && existing.paymentMethod === 'COD' ? 'Paid' : existing.paymentStatus;
    if (useMongo) {
      const doc = await OrderModel.findOneAndUpdate(
        { id },
        { $set: { status, timeline: nextTimeline, paymentStatus: nextPaymentStatus } },
        { new: true }
      ).lean();
      return stripMongoId(doc as Order | null);
    }
    const idx = localStore.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    localStore.orders[idx] = {
      ...localStore.orders[idx],
      status,
      timeline: nextTimeline,
      paymentStatus: nextPaymentStatus,
    };
    persistLocalStore();
    return localStore.orders[idx];
  },

  // SUPPORT TICKETS
  async createSupportTicket(ticket: SupportTicket): Promise<SupportTicket> {
    if (useMongo) {
      await SupportTicketModel.create(ticket);
      return ticket;
    }
    localStore.supportTickets.unshift(ticket);
    persistLocalStore();
    return ticket;
  },

  async listSupportTickets(): Promise<SupportTicket[]> {
    if (useMongo) {
      const docs = await SupportTicketModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map((d) => stripMongoId(d as SupportTicket)!);
    }
    return [...localStore.supportTickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async resolveSupportTicket(id: string): Promise<SupportTicket | null> {
    if (useMongo) {
      const doc = await SupportTicketModel.findOneAndUpdate(
        { id },
        { $set: { status: 'Resolved' } },
        { new: true }
      ).lean();
      return stripMongoId(doc as SupportTicket | null);
    }
    const idx = localStore.supportTickets.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    localStore.supportTickets[idx] = { ...localStore.supportTickets[idx], status: 'Resolved' };
    persistLocalStore();
    return localStore.supportTickets[idx];
  },
};

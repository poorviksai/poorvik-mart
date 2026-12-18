import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  hashPassword,
  isValidImageUrl,
  optionalAuth,
  requireAdmin,
  requireAuth,
  safeString,
  signJwt,
  toPublicUser,
  verifyPassword,
} from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import { db, initDatabase } from './server/db.ts';
import type {
  Address,
  Category,
  Coupon,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  Review,
  SupportTicket,
  UserRecord,
} from './server/types.ts';

dotenv.config();

const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const TEST_PAYMENT_SECRET = crypto.randomBytes(32).toString('hex');

const VALID_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const VALID_PAYMENT_METHODS: ReadonlyArray<PaymentMethod> = ['UPI', 'Card', 'Razorpay', 'COD'];

const resetTokenStore = new Map<string, { tokenHash: string; expiresAt: number }>();
const pendingGatewayOrders = new Map<string, { amount: number; userId: string; expiresAt: number }>();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are supported.'));
    }
  },
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function computeOrderAmounts(
  items: Array<{ price: number; quantity: number }>,
  coupon: Coupon | null
): { subtotal: number; discountAmount: number; deliveryCharge: number; totalAmount: number } {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let discountAmount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrderAmount) {
    if (coupon.discountType === 'percent') {
      discountAmount = Math.min(Math.round((subtotal * coupon.value) / 100), coupon.maxDiscountAmount);
    } else {
      discountAmount = Math.min(coupon.value, coupon.maxDiscountAmount);
    }
    discountAmount = Math.min(discountAmount, subtotal);
  }
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const deliveryCharge = discountedSubtotal >= 999 || discountedSubtotal === 0 ? 0 : 79;
  const totalAmount = discountedSubtotal + deliveryCharge;
  return { subtotal, discountAmount, deliveryCharge, totalAmount };
}

async function startServer(): Promise<void> {
  const { engine } = await initDatabase();
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(UPLOADS_DIR, { dotfiles: 'deny', index: false }));

  // Health Check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      store: 'POORVIK MART',
      database: engine,
      razorpayMode: process.env.RAZORPAY_KEY_ID ? 'razorpay-configured' : 'test-sandbox',
      cloudinaryMode: process.env.CLOUDINARY_CLOUD_NAME ? 'cloudinary-configured' : 'local-uploads',
    });
  });

  // ==========================================
  // AUTHENTICATION & USER PROFILE ROUTES
  // ==========================================

  app.get('/api/auth/admin/status', async (_req: Request, res: Response) => {
    const hasAdmin = await db.hasAnyAdmin();
    const envOverride = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      adminConfigured: hasAdmin || envOverride,
      envOverride,
    });
  });

  app.post('/api/auth/admin/bootstrap', async (req: Request, res: Response) => {
    try {
      if (process.env.ADMIN_PASSWORD?.trim()) {
        res.status(403).json({ error: 'Admin password is managed by server environment configuration.' });
        return;
      }
      const alreadyHasAdmin = await db.hasAnyAdmin();
      if (alreadyHasAdmin) {
        res.status(403).json({ error: 'Admin account has already been claimed. Please sign in.' });
        return;
      }

      const name = safeString(req.body?.name, 80);
      const email = safeString(req.body?.email, 120).toLowerCase();
      const phone = safeString(req.body?.phone, 20);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || !isValidEmail(email) || password.length < 8) {
        res.status(400).json({ error: 'Provide a valid name, email, and password (at least 8 characters).' });
        return;
      }

      const existing = await db.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const adminUser: UserRecord = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        phone,
        passwordHash: hashPassword(password),
        role: 'admin',
        addresses: [],
        wishlist: [],
        createdAt: new Date().toISOString(),
      };
      await db.createUser(adminUser);
      const token = signJwt({ id: adminUser.id, email: adminUser.email, role: 'admin' });
      res.status(201).json({ token, user: toPublicUser(adminUser) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to configure admin account.' });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const name = safeString(req.body?.name, 80);
      const email = safeString(req.body?.email, 120).toLowerCase();
      const phone = safeString(req.body?.phone, 20);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!/^\+?[\d\s-]{8,15}$/.test(phone)) {
        res.status(400).json({ error: 'Please enter a valid mobile number.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      const existing = await db.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email is already registered.' });
        return;
      }

      const newUser: UserRecord = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        phone,
        passwordHash: hashPassword(password),
        role: 'customer',
        addresses: [],
        wishlist: [],
        createdAt: new Date().toISOString(),
      };
      await db.createUser(newUser);
      const token = signJwt({ id: newUser.id, email: newUser.email, role: 'customer' });
      res.status(201).json({ token, user: toPublicUser(newUser) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = safeString(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const portal = safeString(req.body?.portal, 20);

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
      let user = await db.findUserByEmail(email);

      // Server environment ADMIN_PASSWORD override for admin sign-in
      if (envAdminPass && (portal === 'admin' || user?.role === 'admin')) {
        const aBuf = Buffer.from(password);
        const bBuf = Buffer.from(envAdminPass);
        const matchesEnv = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
        if (matchesEnv) {
          if (!user) {
            user = await db.createUser({
              id: `usr-${crypto.randomUUID()}`,
              name: 'Store Administrator',
              email,
              phone: '',
              passwordHash: hashPassword(envAdminPass),
              role: 'admin',
              addresses: [],
              wishlist: [],
              createdAt: new Date().toISOString(),
            });
          } else if (user.role !== 'admin') {
            user = (await db.updateUserRole(user.id, 'admin')) || user;
          }
          const token = signJwt({ id: user.id, email: user.email, role: 'admin' });
          res.json({ token, user: toPublicUser(user) });
          return;
        }
      }

      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (portal === 'admin' && user.role !== 'admin') {
        res.status(403).json({ error: 'This account does not have administrator privileges.' });
        return;
      }

      const token = signJwt({ id: user.id, email: user.email, role: user.role });
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Login failed.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const email = safeString(req.body?.email, 120).toLowerCase();
      const phone = safeString(req.body?.phone, 20).replace(/\D/g, '');
      if (!isValidEmail(email) || phone.length < 4) {
        res.status(400).json({ error: 'Enter your registered email and mobile number.' });
        return;
      }
      const user = await db.findUserByEmail(email);
      const userPhoneDigits = (user?.phone || '').replace(/\D/g, '');
      if (!user || !userPhoneDigits || userPhoneDigits.slice(-6) !== phone.slice(-6)) {
        res.status(400).json({ error: 'We could not verify an account matching that email and mobile number.' });
        return;
      }

      const rawResetToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawResetToken).digest('hex');
      resetTokenStore.set(email, {
        tokenHash,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
      res.json({
        verified: true,
        resetToken: rawResetToken,
        message: 'Identity verified. Set your new password below.',
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Password recovery failed.' });
    }
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const email = safeString(req.body?.email, 120).toLowerCase();
      const resetToken = safeString(req.body?.resetToken, 128);
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!isValidEmail(email) || !resetToken || newPassword.length < 6) {
        res.status(400).json({ error: 'Valid reset token and a new password (6+ characters) are required.' });
        return;
      }

      const entry = resetTokenStore.get(email);
      if (!entry || Date.now() > entry.expiresAt) {
        resetTokenStore.delete(email);
        res.status(400).json({ error: 'Reset session expired. Please verify your details again.' });
        return;
      }

      const incomingHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      if (!crypto.timingSafeEqual(Buffer.from(incomingHash), Buffer.from(entry.tokenHash))) {
        res.status(400).json({ error: 'Invalid reset token.' });
        return;
      }

      const user = await db.findUserByEmail(email);
      if (!user) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      await db.updateUser(user.id, { passwordHash: hashPassword(newPassword) });
      resetTokenStore.delete(email);
      res.json({ message: 'Password updated successfully. You can now sign in.' });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to reset password.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = await db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.put('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const name = safeString(req.body?.name, 80);
    const phone = safeString(req.body?.phone, 20);
    if (name.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    const updated = await db.updateUser(req.user!.id, { name, phone });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  app.post('/api/auth/addresses', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = await db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const fullName = safeString(req.body?.fullName, 80);
    const phone = safeString(req.body?.phone, 20);
    const street = safeString(req.body?.street, 200);
    const city = safeString(req.body?.city, 80);
    const state = safeString(req.body?.state, 80);
    const postalCode = safeString(req.body?.postalCode, 16);
    const label = safeString(req.body?.label, 30) || 'Home';
    const isDefault = Boolean(req.body?.isDefault);

    if (!fullName || !phone || !street || !city || !state || !postalCode) {
      res.status(400).json({ error: 'All delivery address fields are required.' });
      return;
    }

    const newAddr: Address = {
      id: `addr-${crypto.randomUUID()}`,
      label,
      fullName,
      phone,
      street,
      city,
      state,
      postalCode,
      isDefault: isDefault || user.addresses.length === 0,
    };

    const nextAddresses = user.addresses.map((a) =>
      newAddr.isDefault ? { ...a, isDefault: false } : a
    );
    nextAddresses.push(newAddr);

    const updated = await db.updateUser(user.id, { addresses: nextAddresses });
    res.status(201).json({ user: toPublicUser(updated!) });
  });

  app.delete('/api/auth/addresses/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = await db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const nextAddresses = user.addresses.filter((a) => a.id !== req.params.id);
    if (nextAddresses.length > 0 && !nextAddresses.some((a) => a.isDefault)) {
      nextAddresses[0] = { ...nextAddresses[0], isDefault: true };
    }
    const updated = await db.updateUser(user.id, { addresses: nextAddresses });
    res.json({ user: toPublicUser(updated!) });
  });

  app.post('/api/wishlist/toggle', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const productId = safeString(req.body?.productId, 80);
    if (!productId) {
      res.status(400).json({ error: 'Product ID is required.' });
      return;
    }
    const user = await db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const exists = user.wishlist.includes(productId);
    const nextWishlist = exists
      ? user.wishlist.filter((id) => id !== productId)
      : [...user.wishlist, productId];
    const updated = await db.updateUser(user.id, { wishlist: nextWishlist });
    res.json({ user: toPublicUser(updated!), wishlisted: !exists });
  });

  // ==========================================
  // CATALOG, SEARCH, REVIEWS & COUPONS
  // ==========================================

  app.get('/api/categories', async (_req: Request, res: Response) => {
    const categories = await db.listCategories();
    res.json({ categories });
  });

  app.get('/api/products', async (req: Request, res: Response) => {
    let products = await db.listProducts();
    const search = safeString(req.query.search, 100).toLowerCase();
    const category = safeString(req.query.category, 80);
    const section = safeString(req.query.section, 30);
    const sort = safeString(req.query.sort, 30) || 'popularity';
    const minPrice = Number(req.query.minPrice || 0);
    const maxPrice = Number(req.query.maxPrice || 0);
    const minRating = Number(req.query.minRating || 0);

    if (search) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.brand.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search)
      );
    }

    if (category && category !== 'All') {
      products = products.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }

    if (section === 'featured') {
      products = products.filter((p) => p.isFeatured);
    } else if (section === 'bestseller') {
      products = products.filter((p) => p.isBestSeller);
    } else if (section === 'new') {
      products = products.filter((p) => p.isNewArrival);
    } else if (section === 'deals') {
      products = products.filter((p) => p.discountPercentage >= 25);
    }

    if (!Number.isNaN(minPrice) && minPrice > 0) {
      products = products.filter((p) => p.discountedPrice >= minPrice);
    }
    if (!Number.isNaN(maxPrice) && maxPrice > 0) {
      products = products.filter((p) => p.discountedPrice <= maxPrice);
    }
    if (!Number.isNaN(minRating) && minRating > 0) {
      products = products.filter((p) => p.rating >= minRating);
    }

    if (sort === 'price-asc') {
      products.sort((a, b) => a.discountedPrice - b.discountedPrice);
    } else if (sort === 'price-desc') {
      products.sort((a, b) => b.discountedPrice - a.discountedPrice);
    } else if (sort === 'newest') {
      products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (sort === 'discount') {
      products.sort((a, b) => b.discountPercentage - a.discountPercentage);
    } else {
      products.sort((a, b) => b.soldCount - a.soldCount);
    }

    res.json({ products });
  });

  app.get('/api/products/:id', async (req: Request, res: Response) => {
    const product = await db.findProductById(String(req.params.id));
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const reviews = await db.listReviewsForProduct(product.id);
    const allProducts = await db.listProducts();
    const relatedProducts = allProducts
      .filter((p) => p.id !== product.id && (p.category === product.category || p.isFeatured))
      .slice(0, 4);

    res.json({ product, reviews, relatedProducts });
  });

  app.post('/api/products/:id/reviews', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const product = await db.findProductById(String(req.params.id));
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const rating = Number(req.body?.rating);
    const title = safeString(req.body?.title, 100);
    const comment = safeString(req.body?.comment, 800);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    if (!title || !comment) {
      res.status(400).json({ error: 'Please provide both a review headline and comment.' });
      return;
    }

    const user = await db.findUserById(req.user!.id);
    const review: Review = {
      id: `rev-${crypto.randomUUID()}`,
      productId: product.id,
      userId: req.user!.id,
      userName: user?.name || 'Verified Customer',
      rating,
      title,
      comment,
      createdAt: new Date().toISOString(),
    };
    await db.addReview(review);
    const updatedProduct = await db.findProductById(product.id);
    const reviews = await db.listReviewsForProduct(product.id);
    res.status(201).json({ review, product: updatedProduct, reviews });
  });

  app.post('/api/coupons/validate', async (req: Request, res: Response) => {
    const code = safeString(req.body?.code, 30).toUpperCase();
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code) {
      res.status(400).json({ error: 'Enter a coupon code.' });
      return;
    }
    const coupon = await db.findCouponByCode(code);
    if (!coupon || !coupon.active) {
      res.status(404).json({ error: 'Invalid or expired coupon code.' });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Minimum order of ₹${coupon.minOrderAmount.toLocaleString('en-IN')} required for ${coupon.code}.`,
      });
      return;
    }
    const amounts = computeOrderAmounts([{ price: subtotal, quantity: 1 }], coupon);
    res.json({
      coupon,
      discountAmount: amounts.discountAmount,
    });
  });

  app.get('/api/coupons/public', async (_req: Request, res: Response) => {
    const coupons = await db.listCoupons();
    res.json({ coupons: coupons.filter((c) => c.active) });
  });

  // ==========================================
  // PAYMENT GATEWAY & ORDER ROUTES
  // ==========================================

  app.post('/api/payments/create-order', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const couponCode = safeString(req.body?.couponCode, 30).toUpperCase();
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Cart is empty.' });
        return;
      }

      const resolvedItems: OrderItem[] = [];
      for (const entry of rawItems) {
        const productId = safeString(entry?.productId, 80);
        const quantity = Number(entry?.quantity);
        if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
          res.status(400).json({ error: 'Invalid cart item or quantity.' });
          return;
        }
        const product = await db.findProductById(productId);
        if (!product) {
          res.status(404).json({ error: 'One or more products are no longer available.' });
          return;
        }
        if (product.stock < quantity) {
          res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
          return;
        }
        resolvedItems.push({
          productId: product.id,
          name: product.name,
          image: product.image,
          price: product.discountedPrice,
          quantity,
        });
      }

      const coupon = couponCode ? await db.findCouponByCode(couponCode) : null;
      const amounts = computeOrderAmounts(resolvedItems, coupon);

      const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim();
      const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

      if (rzpKeyId && rzpKeySecret) {
        const authHeader = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amounts.totalAmount * 100,
            currency: 'INR',
            receipt: `pm_rcpt_${Date.now()}`,
          }),
        });
        const rzpData = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
        if (!rzpRes.ok || !rzpData.id) {
          res.status(502).json({ error: rzpData.error?.description || 'Payment gateway initialization failed.' });
          return;
        }
        pendingGatewayOrders.set(rzpData.id, {
          amount: amounts.totalAmount,
          userId: req.user!.id,
          expiresAt: Date.now() + 20 * 60 * 1000,
        });
        res.json({
          mode: 'razorpay',
          gatewayOrderId: rzpData.id,
          keyId: rzpKeyId,
          amount: amounts.totalAmount,
          currency: 'INR',
          ...amounts,
        });
        return;
      }

      // Built-in Razorpay Test Sandbox Mode
      const gatewayOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      pendingGatewayOrders.set(gatewayOrderId, {
        amount: amounts.totalAmount,
        userId: req.user!.id,
        expiresAt: Date.now() + 20 * 60 * 1000,
      });
      res.json({
        mode: 'test-sandbox',
        gatewayOrderId,
        amount: amounts.totalAmount,
        currency: 'INR',
        ...amounts,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Could not initialize payment.' });
    }
  });

  app.post('/api/payments/authorize-test', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const gatewayOrderId = safeString(req.body?.gatewayOrderId, 100);
    const pending = pendingGatewayOrders.get(gatewayOrderId);
    if (!pending || pending.userId !== req.user!.id || Date.now() > pending.expiresAt) {
      res.status(400).json({ error: 'Payment session expired. Please try again.' });
      return;
    }
    const paymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', TEST_PAYMENT_SECRET)
      .update(`${gatewayOrderId}|${paymentId}`)
      .digest('hex');

    res.json({
      gatewayOrderId,
      paymentId,
      signature,
    });
  });

  app.post('/api/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const shippingRaw = req.body?.shipping || {};
      const couponCode = safeString(req.body?.couponCode, 30).toUpperCase();
      const paymentMethod = safeString(req.body?.paymentMethod, 30) as PaymentMethod;

      if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
        res.status(400).json({ error: 'Select a valid payment method.' });
        return;
      }

      const fullName = safeString(shippingRaw.fullName, 80);
      const phone = safeString(shippingRaw.phone, 20);
      const street = safeString(shippingRaw.street, 200);
      const city = safeString(shippingRaw.city, 80);
      const state = safeString(shippingRaw.state, 80);
      const postalCode = safeString(shippingRaw.postalCode, 16);

      if (!fullName || !/^\+?[\d\s-]{8,15}$/.test(phone) || !street || !city || !state || !postalCode) {
        res.status(400).json({ error: 'Complete shipping name, valid mobile number, and full delivery address.' });
        return;
      }

      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Cannot place an empty order.' });
        return;
      }

      const resolvedItems: OrderItem[] = [];
      for (const entry of rawItems) {
        const productId = safeString(entry?.productId, 80);
        const quantity = Number(entry?.quantity);
        if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
          res.status(400).json({ error: 'Invalid item quantity.' });
          return;
        }
        const product = await db.findProductById(productId);
        if (!product) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }
        if (product.stock < quantity) {
          res.status(400).json({ error: `Insufficient stock for ${product.name}.` });
          return;
        }
        resolvedItems.push({
          productId: product.id,
          name: product.name,
          image: product.image,
          price: product.discountedPrice,
          quantity,
        });
      }

      const coupon = couponCode ? await db.findCouponByCode(couponCode) : null;
      const amounts = computeOrderAmounts(resolvedItems, coupon);

      let paymentStatus: 'Pending' | 'Paid' = 'Pending';
      let paymentId: string | null = null;
      let gatewayOrderId: string | null = null;

      if (paymentMethod !== 'COD') {
        const pv = req.body?.paymentVerification || {};
        gatewayOrderId = safeString(pv.gatewayOrderId, 100);
        paymentId = safeString(pv.paymentId, 100);
        const signature = safeString(pv.signature, 150);

        const pending = pendingGatewayOrders.get(gatewayOrderId);
        if (!pending || pending.userId !== req.user!.id || pending.amount !== amounts.totalAmount) {
          res.status(400).json({ error: 'Payment amount mismatch or expired session.' });
          return;
        }

        const secretToUse = process.env.RAZORPAY_KEY_SECRET?.trim() || TEST_PAYMENT_SECRET;
        const expectedSig = crypto
          .createHmac('sha256', secretToUse)
          .update(`${gatewayOrderId}|${paymentId}`)
          .digest('hex');

        if (
          signature.length !== expectedSig.length ||
          !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))
        ) {
          res.status(400).json({ error: 'Payment signature verification failed.' });
          return;
        }
        pendingGatewayOrders.delete(gatewayOrderId);
        paymentStatus = 'Paid';
      }

      // Update inventory
      for (const item of resolvedItems) {
        const product = await db.findProductById(item.productId);
        if (product) {
          await db.updateProduct(product.id, {
            stock: Math.max(0, product.stock - item.quantity),
            soldCount: product.soldCount + item.quantity,
          });
        }
      }

      const now = new Date().toISOString();
      const orderNumber = `PM-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const order: Order = {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber,
        userId: req.user!.id,
        customerEmail: req.user!.email,
        items: resolvedItems,
        shipping: { fullName, phone, street, city, state, postalCode },
        subtotal: amounts.subtotal,
        discountAmount: amounts.discountAmount,
        couponCode: amounts.discountAmount > 0 && coupon ? coupon.code : null,
        deliveryCharge: amounts.deliveryCharge,
        totalAmount: amounts.totalAmount,
        paymentMethod,
        paymentStatus,
        paymentId,
        gatewayOrderId,
        status: paymentStatus === 'Paid' ? 'Confirmed' : 'Pending',
        timeline: [
          {
            status: 'Pending',
            timestamp: now,
            note: 'Order placed on POORVIK MART.',
          },
          ...(paymentStatus === 'Paid'
            ? [
                {
                  status: 'Confirmed' as OrderStatus,
                  timestamp: now,
                  note: `Payment verified (${paymentMethod}). Preparing shipment.`,
                },
              ]
            : []),
        ],
        createdAt: now,
      };

      await db.createOrder(order);
      res.status(201).json({ order });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Could not place order.' });
    }
  });

  app.get('/api/orders/my', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const orders = await db.listOrdersByUser(req.user!.id);
    res.json({ orders });
  });

  app.get('/api/orders/track/:orderNumber', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    const order = await db.findOrderByNumber(String(req.params.orderNumber));
    if (!order) {
      res.status(404).json({ error: 'No order found with that tracking number.' });
      return;
    }

    const phoneQuery = safeString(req.query.phone, 20).replace(/\D/g, '');
    const orderPhone = order.shipping.phone.replace(/\D/g, '');
    const isOwner = req.user && (req.user.id === order.userId || req.user.role === 'admin');
    const phoneVerified = phoneQuery.length >= 4 && orderPhone.endsWith(phoneQuery.slice(-4));

    if (isOwner || phoneVerified) {
      res.json({ order, fullAccess: true });
      return;
    }

    // Redact PII for unauthenticated lookup without phone match
    res.json({
      fullAccess: false,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        timeline: order.timeline,
        createdAt: order.createdAt,
        itemCount: order.items.reduce((s, i) => s + i.quantity, 0),
        city: order.shipping.city,
      },
    });
  });

  app.get('/api/orders/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const order = await db.findOrderById(String(req.params.id));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.userId !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to view this order.' });
      return;
    }
    res.json({ order });
  });

  // ==========================================
  // SUPPORT ROUTES
  // ==========================================

  app.post('/api/support', async (req: Request, res: Response) => {
    const name = safeString(req.body?.name, 80);
    const email = safeString(req.body?.email, 120).toLowerCase();
    const phone = safeString(req.body?.phone, 20);
    const subject = safeString(req.body?.subject, 120);
    const message = safeString(req.body?.message, 1500);
    const orderNumber = safeString(req.body?.orderNumber, 40) || null;

    if (!name || !isValidEmail(email) || !subject || message.length < 10) {
      res.status(400).json({ error: 'Please complete your name, valid email, subject, and message (10+ characters).' });
      return;
    }

    const ticket: SupportTicket = {
      id: `tkt-${crypto.randomUUID()}`,
      referenceNumber: `SUP-${Date.now().toString().slice(-6)}`,
      name,
      email,
      phone,
      subject,
      message,
      orderNumber,
      status: 'Open',
      createdAt: new Date().toISOString(),
    };
    await db.createSupportTicket(ticket);
    res.status(201).json({ ticket });
  });

  // ==========================================
  // ADMIN DASHBOARD ROUTES
  // ==========================================

  app.get('/api/admin/stats', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    const [orders, products, users, categories, tickets] = await Promise.all([
      db.listAllOrders(),
      db.listProducts(),
      db.listUsers(),
      db.listCategories(),
      db.listSupportTickets(),
    ]);

    const nonCancelledOrders = orders.filter((o) => o.status !== 'Cancelled');
    const totalRevenue = nonCancelledOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const paidRevenue = nonCancelledOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const categorySales = new Map<string, { revenue: number; units: number }>();
    const productCategoryMap = new Map(products.map((p) => [p.id, p.category]));
    for (const order of nonCancelledOrders) {
      for (const item of order.items) {
        const cat = productCategoryMap.get(item.productId) || 'General';
        const prev = categorySales.get(cat) || { revenue: 0, units: 0 };
        categorySales.set(cat, {
          revenue: prev.revenue + item.price * item.quantity,
          units: prev.units + item.quantity,
        });
      }
    }

    const categoryBreakdown = categories.map((c) => ({
      category: c.name,
      productCount: c.productCount || 0,
      revenue: categorySales.get(c.name)?.revenue || 0,
      unitsSold: categorySales.get(c.name)?.units || 0,
    }));

    res.json({
      totalRevenue,
      paidRevenue,
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => o.status === 'Pending' || o.status === 'Confirmed').length,
      totalProducts: products.length,
      lowStockProducts: products.filter((p) => p.stock <= 10).length,
      totalUsers: users.length,
      openTickets: tickets.filter((t) => t.status === 'Open').length,
      categoryBreakdown,
      recentOrders: orders.slice(0, 6),
    });
  });

  app.post(
    '/api/admin/upload',
    requireAuth,
    requireAdmin,
    upload.single('image'),
    async (req: Request, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Please choose a JPG, PNG, or WebP image file.' });
          return;
        }

        const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
        const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
        const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

        if (cloudName && apiKey && apiSecret) {
          const timestamp = Math.floor(Date.now() / 1000).toString();
          const folder = 'poorvik-mart-products';
          const sigPayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
          const signature = crypto.createHash('sha1').update(sigPayload).digest('hex');

          const form = new FormData();
          const blob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
          form.append('file', blob, req.file.originalname);
          form.append('api_key', apiKey);
          form.append('timestamp', timestamp);
          form.append('folder', folder);
          form.append('signature', signature);

          const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
            method: 'POST',
            body: form,
          });
          const cloudData = (await cloudRes.json()) as { secure_url?: string; error?: { message?: string } };
          if (!cloudRes.ok || !cloudData.secure_url) {
            res.status(502).json({ error: cloudData.error?.message || 'Cloudinary upload failed.' });
            return;
          }
          res.json({ url: cloudData.secure_url, provider: 'cloudinary' });
          return;
        }

        // Local confined upload fallback
        const extMap: Record<string, string> = {
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
        };
        const ext = extMap[req.file.mimetype] || 'jpg';
        const filename = `prod-${crypto.randomUUID()}.${ext}`;
        const resolved = path.resolve(UPLOADS_DIR, filename);
        if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        fs.writeFileSync(resolved, req.file.buffer);
        res.json({ url: `/uploads/${filename}`, provider: 'local' });
      } catch (err) {
        res.status(500).json({ error: (err as Error).message || 'Image upload failed.' });
      }
    }
  );

  app.post('/api/admin/products', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const name = safeString(req.body?.name, 140);
    const brand = safeString(req.body?.brand, 60) || 'POORVIK MART';
    const category = safeString(req.body?.category, 80);
    const description = safeString(req.body?.description, 1500);
    const image = safeString(req.body?.image, 400);
    const originalPrice = Number(req.body?.originalPrice);
    const discountedPrice = Number(req.body?.discountedPrice);
    const stock = Number(req.body?.stock ?? 25);

    if (!name || !category || !description || !isValidImageUrl(image)) {
      res.status(400).json({ error: 'Product name, category, description, and a valid image URL are required.' });
      return;
    }
    if (!Number.isFinite(originalPrice) || originalPrice <= 0 || !Number.isFinite(discountedPrice) || discountedPrice <= 0) {
      res.status(400).json({ error: 'Valid positive prices are required.' });
      return;
    }
    const finalDiscounted = Math.min(discountedPrice, originalPrice);
    const discountPercentage = Math.round(((originalPrice - finalDiscounted) / originalPrice) * 100);

    const product: Product = {
      id: `prod-${crypto.randomUUID()}`,
      name,
      slug: slugify(name),
      brand,
      category,
      description,
      image,
      gallery: [image],
      originalPrice,
      discountedPrice: finalDiscounted,
      discountPercentage,
      rating: 4.5,
      reviewCount: 0,
      stock: Number.isInteger(stock) && stock >= 0 ? stock : 25,
      soldCount: 0,
      isFeatured: Boolean(req.body?.isFeatured),
      isBestSeller: Boolean(req.body?.isBestSeller),
      isNewArrival: Boolean(req.body?.isNewArrival ?? true),
      specifications:
        typeof req.body?.specifications === 'object' && req.body.specifications !== null
          ? req.body.specifications
          : {},
      createdAt: new Date().toISOString(),
    };

    await db.createProduct(product);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const existing = await db.findProductById(String(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const name = safeString(req.body?.name, 140) || existing.name;
    const brand = safeString(req.body?.brand, 60) || existing.brand;
    const category = safeString(req.body?.category, 80) || existing.category;
    const description = safeString(req.body?.description, 1500) || existing.description;
    const image = safeString(req.body?.image, 400) || existing.image;
    if (!isValidImageUrl(image)) {
      res.status(400).json({ error: 'Invalid product image URL.' });
      return;
    }
    const originalPrice = Number(req.body?.originalPrice ?? existing.originalPrice);
    const discountedPrice = Number(req.body?.discountedPrice ?? existing.discountedPrice);
    const stock = Number(req.body?.stock ?? existing.stock);
    if (originalPrice <= 0 || discountedPrice <= 0) {
      res.status(400).json({ error: 'Prices must be greater than zero.' });
      return;
    }
    const finalDiscounted = Math.min(discountedPrice, originalPrice);
    const discountPercentage = Math.round(((originalPrice - finalDiscounted) / originalPrice) * 100);

    const updated = await db.updateProduct(existing.id, {
      name,
      slug: slugify(name),
      brand,
      category,
      description,
      image,
      gallery: [image],
      originalPrice,
      discountedPrice: finalDiscounted,
      discountPercentage,
      stock: Number.isInteger(stock) && stock >= 0 ? stock : existing.stock,
      isFeatured: req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : existing.isFeatured,
      isBestSeller: req.body?.isBestSeller !== undefined ? Boolean(req.body.isBestSeller) : existing.isBestSeller,
      isNewArrival: req.body?.isNewArrival !== undefined ? Boolean(req.body.isNewArrival) : existing.isNewArrival,
    });

    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const ok = await db.deleteProduct(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const name = safeString(req.body?.name, 80);
    const description = safeString(req.body?.description, 240);
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const existing = (await db.listCategories()).find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      res.status(409).json({ error: 'Category already exists.' });
      return;
    }
    const cat: Category = {
      id: `cat-${crypto.randomUUID()}`,
      name,
      slug: slugify(name),
      description: description || `Shop curated ${name} essentials.`,
    };
    await db.createCategory(cat);
    res.status(201).json({ category: cat });
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const ok = await db.deleteCategory(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    const orders = await db.listAllOrders();
    res.json({ orders });
  });

  app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const status = safeString(req.body?.status, 40) as OrderStatus;
    const note = safeString(req.body?.note, 200) || `Order status updated to ${status}.`;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const updated = await db.updateOrderStatus(String(req.params.id), status, note);
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: updated });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    const users = await db.listUsers();
    res.json({ users: users.map(toPublicUser) });
  });

  app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const role = safeString(req.body?.role, 20);
    if (role !== 'customer' && role !== 'admin') {
      res.status(400).json({ error: 'Role must be customer or admin.' });
      return;
    }
    if (req.params.id === req.user!.id && role !== 'admin') {
      res.status(400).json({ error: 'You cannot revoke your own administrator role.' });
      return;
    }
    const updated = await db.updateUserRole(String(req.params.id), role);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  app.get('/api/admin/coupons', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    const coupons = await db.listCoupons();
    res.json({ coupons });
  });

  app.post('/api/admin/coupons', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const code = safeString(req.body?.code, 30).toUpperCase();
    const description = safeString(req.body?.description, 150);
    const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
    const value = Number(req.body?.value);
    const minOrderAmount = Number(req.body?.minOrderAmount || 0);
    const maxDiscountAmount = Number(req.body?.maxDiscountAmount || value);

    if (!code || !Number.isFinite(value) || value <= 0) {
      res.status(400).json({ error: 'Valid coupon code and discount value are required.' });
      return;
    }
    const existing = await db.findCouponByCode(code);
    if (existing) {
      res.status(409).json({ error: 'Coupon code already exists.' });
      return;
    }
    const coupon: Coupon = {
      id: `coup-${crypto.randomUUID()}`,
      code,
      description: description || `${code} promotional discount`,
      discountType,
      value,
      minOrderAmount: Math.max(0, minOrderAmount),
      maxDiscountAmount: Math.max(1, maxDiscountAmount),
      active: true,
    };
    await db.createCoupon(coupon);
    res.status(201).json({ coupon });
  });

  app.delete('/api/admin/coupons/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const ok = await db.deleteCoupon(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/admin/support', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    const tickets = await db.listSupportTickets();
    res.json({ tickets });
  });

  app.patch('/api/admin/support/:id/resolve', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const ticket = await db.resolveSupportTicket(String(req.params.id));
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    res.json({ ticket });
  });

  // Error handler for Multer / JSON parsing
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: err.message || 'Invalid request.' });
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`POORVIK MART running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start POORVIK MART server:', err);
  process.exit(1);
});

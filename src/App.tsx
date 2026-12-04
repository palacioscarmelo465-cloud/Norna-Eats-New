import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {CartDrawer} from './components/CartDrawer';
import {Header} from './components/Header';
import {LoginView} from './components/LoginView';
import {OrdersHistoryView} from './components/OrdersHistoryView';
import {OrderTrackerView} from './components/OrderTrackerView';
import {PackageDeliveryView} from './components/PackageDeliveryView';
import {PromoBanner} from './components/PromoBanner';
import {RestaurantMenuModal} from './components/RestaurantMenuModal';
import {StorefrontView} from './components/StorefrontView';
import {
  haversineDistanceMiles,
  interpolatePathPosition,
  PROMO_OFFERS,
  RESTAURANTS,
  SAMPLE_COURIERS,
} from './data/restaurants';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AppUserAccount,
  AppView,
  CartItem,
  LatLngLiteral,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PackageDeliveryDetails,
  PromoOffer,
  Restaurant,
} from './types/delivery';

const LOCAL_USER_STORAGE_KEY = 'norna_eats_local_user';
const DEFAULT_ADDRESS = '401 Congress Ave, Apt 6B, Austin, TX 78701';

const SEED_PAST_ORDER: OrderRecord = {
  id: 'NE-3910',
  orderType: 'food',
  pickupTitle: RESTAURANTS[1].name,
  pickupAddress: RESTAURANTS[1].address,
  pickupCoords: RESTAURANTS[1].coordinates,
  dropoffCoords: RESTAURANTS[1].defaultDropoff.coordinates,
  imageUrl: RESTAURANTS[1].imageUrl,
  restaurant: RESTAURANTS[1],
  items: [
    {
      cartItemId: 'seed-1',
      restaurantId: RESTAURANTS[1].id,
      restaurantName: RESTAURANTS[1].name,
      item: RESTAURANTS[1].menu[0],
      quantity: 1,
      selectedChoices: {'Brisket Cut': 'Moist (Fatty)'},
      extraPrice: 0,
      specialNote: '',
    },
    {
      cartItemId: 'seed-2',
      restaurantId: RESTAURANTS[1].id,
      restaurantName: RESTAURANTS[1].name,
      item: RESTAURANTS[1].menu[2],
      quantity: 1,
      selectedChoices: {},
      extraPrice: 0,
      specialNote: '',
    },
  ],
  subtotal: 31.9,
  deliveryFee: 2.49,
  serviceFee: 2.55,
  tipAmount: 6.0,
  total: 42.94,
  dropoffAddress: DEFAULT_ADDRESS,
  dropoffNote: 'Leave on porch bench.',
  dropoffOption: 'Leave at door',
  status: 'delivered',
  courier: SAMPLE_COURIERS[0],
  progress: 1,
  routePath: RESTAURANTS[1].routeWaypoints,
  placedAt: 'Yesterday · 7:15 PM',
  messages: [
    {
      id: 'm-seed-1',
      sender: 'courier',
      text: 'Picked up your brisket platter from Redwood Smokehouse. On my way!',
      timestamp: '7:26 PM',
    },
    {
      id: 'm-seed-2',
      sender: 'courier',
      text: 'Dropped off on the porch bench as requested. Enjoy!',
      timestamp: '7:39 PM',
    },
  ],
  customerRating: 5,
};

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function readLocalAccount(): AppUserAccount | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppUserAccount;
  } catch {
    return null;
  }
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activeView, setActiveView] = useState<AppView>('storefront');
  const [deliveryAddress, setDeliveryAddress] =
    useState<string>(DEFAULT_ADDRESS);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([SEED_PAST_ORDER]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [simulationSpeed, setSimulationSpeed] = useState<1 | 3>(1);

  const [isPromoBannerVisible, setIsPromoBannerVisible] = useState(true);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<AppUserAccount | null>(() =>
    readLocalAccount()
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [pendingQuickAddConflict, setPendingQuickAddConflict] = useState<{
    item: CartItem;
    existingRestaurantName: string;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const syncedCompletedRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Firebase Auth listener & profile hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setCurrentUser(readLocalAccount());
        return;
      }

      const fallbackAccount: AppUserAccount = {
        uid: user.uid,
        displayName: (user.displayName || 'Norna Customer').slice(0, 80),
        email: (user.email || '').slice(0, 160),
        photoUrl: user.photoURL || undefined,
        phone: '',
        defaultAddress: DEFAULT_ADDRESS,
        savedCity: 'Austin, TX',
        authMode: 'google',
      };

      setCurrentUser(fallbackAccount);

      const publicRef = doc(db, 'users', user.uid);
      const privateRef = doc(db, 'users', user.uid, 'private', 'info');

      try {
        const [pubSnap, privSnap] = await Promise.all([
          getDoc(publicRef),
          getDoc(privateRef),
        ]);

        if (pubSnap.exists() && privSnap.exists()) {
          const pub = pubSnap.data();
          const priv = privSnap.data();
          const hydrated: AppUserAccount = {
            uid: user.uid,
            displayName: String(pub.displayName || fallbackAccount.displayName),
            email: String(priv.email || fallbackAccount.email),
            photoUrl: user.photoURL || undefined,
            phone: String(priv.phone || ''),
            defaultAddress: String(priv.defaultAddress || DEFAULT_ADDRESS),
            savedCity: String(pub.savedCity || 'Austin, TX'),
            authMode: 'google',
          };
          setCurrentUser(hydrated);
          if (hydrated.defaultAddress) {
            setDeliveryAddress(hydrated.defaultAddress);
          }
        } else if (user.emailVerified && user.email) {
          const batch = writeBatch(db);
          batch.set(publicRef, {
            uid: user.uid,
            displayName: fallbackAccount.displayName,
            savedCity: fallbackAccount.savedCity,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(privateRef, {
            uid: user.uid,
            email: fallbackAccount.email,
            phone: '',
            defaultAddress: DEFAULT_ADDRESS.slice(0, 200),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        }
      } catch (err) {
        console.error('Failed loading/initializing user profile:', err);
      }
    });

    return () => unsubscribe();
  }, []);

  // Firestore orders snapshot for signed-in Google account
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', firebaseUser.uid)
    );

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const cloudOrders: OrderRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const isPkg = data.orderType === 'package';
          const fallbackRest = RESTAURANTS[0];
          return {
            id: String(data.id || docSnap.id),
            orderType: isPkg ? 'package' : 'food',
            pickupTitle: String(data.title || 'Norna Order'),
            pickupAddress: String(data.pickupAddress || fallbackRest.address),
            pickupCoords: fallbackRest.coordinates,
            dropoffCoords: fallbackRest.defaultDropoff.coordinates,
            imageUrl: isPkg ? undefined : fallbackRest.imageUrl,
            items: [],
            subtotal: Number(data.total || 0),
            deliveryFee: 0,
            serviceFee: 0,
            tipAmount: Number(data.tipAmount || 0),
            total: Number(data.total || 0),
            dropoffAddress: String(data.dropoffAddress || DEFAULT_ADDRESS),
            dropoffNote: String(data.summaryText || ''),
            dropoffOption: 'Leave at door',
            status: (data.status as OrderStatus) || 'delivered',
            courier: SAMPLE_COURIERS[0],
            progress: data.status === 'delivered' ? 1 : 0.5,
            routePath: fallbackRest.routeWaypoints,
            placedAt: 'Synced Order',
            messages: [],
            customerRating:
              typeof data.customerRating === 'number'
                ? data.customerRating
                : undefined,
            packageDetails: isPkg
              ? {
                  packageSize: 'medium_box',
                  packageSizeLabel: String(data.summaryText || 'Package'),
                  maxWeightLbs: 15,
                  category: 'Gifts & Parcels',
                  fragile: false,
                  cityLabel: 'US Hub',
                  pickupContactName: 'Sender',
                  pickupContactPhone: '',
                  dropoffContactName: 'Recipient',
                  dropoffContactPhone: '',
                  instructions: '',
                }
              : undefined,
          };
        });

        setOrders((prev) => {
          const existingIds = new Set(prev.map((o) => o.id));
          const merged = [...prev];
          cloudOrders.forEach((co) => {
            if (!existingIds.has(co.id)) {
              merged.push(co);
            }
          });
          return merged;
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser]);

  const persistOrderToFirestore = useCallback(
    async (order: OrderRecord) => {
      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const summaryText =
        order.orderType === 'package' && order.packageDetails
          ? `${order.packageDetails.packageSizeLabel} · ${order.packageDetails.category}`
          : order.items
              .map((i) => `${i.quantity}x ${i.item.name}`)
              .join(', ') || order.pickupTitle;

      const path = `orders/${order.id}`;
      try {
        await setDoc(doc(db, 'orders', order.id), {
          id: order.id.slice(0, 64),
          userId: firebaseUser.uid,
          orderType: order.orderType,
          title: order.pickupTitle.slice(0, 120),
          pickupAddress: order.pickupAddress.slice(0, 200),
          dropoffAddress: order.dropoffAddress.slice(0, 200),
          summaryText: summaryText.slice(0, 240),
          courierName: order.courier.name.slice(0, 80),
          tipAmount: Number(order.tipAmount.toFixed(2)),
          total: Number(order.total.toFixed(2)),
          status: order.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [firebaseUser]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
      showToast('Signed in with Google');
      setActiveView('storefront');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleLocalSignIn = useCallback(
    (params: {displayName: string; email: string; defaultAddress: string}) => {
      const account: AppUserAccount = {
        uid: `local-${Date.now()}`,
        displayName: params.displayName.slice(0, 80),
        email: params.email.slice(0, 160),
        phone: '',
        defaultAddress: params.defaultAddress || DEFAULT_ADDRESS,
        savedCity: 'Austin, TX',
        authMode: 'local',
      };
      localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(account));
      setCurrentUser(account);
      showToast(`Welcome, ${account.displayName}`);
      setActiveView('storefront');
    },
    [showToast]
  );

  const handleUpdateAccountProfile = useCallback(
    async (params: {
      displayName: string;
      phone: string;
      defaultAddress: string;
      savedCity: string;
    }) => {
      if (!currentUser) return;
      const updated: AppUserAccount = {
        ...currentUser,
        displayName: params.displayName.slice(0, 80),
        phone: params.phone.slice(0, 32),
        defaultAddress: params.defaultAddress.slice(0, 200),
        savedCity: params.savedCity.slice(0, 80),
      };
      setCurrentUser(updated);
      setDeliveryAddress(updated.defaultAddress);

      if (updated.authMode === 'local') {
        localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(updated));
        showToast('Profile preferences saved');
        return;
      }

      if (firebaseUser && firebaseUser.emailVerified) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            displayName: updated.displayName,
            savedCity: updated.savedCity,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
            email: updated.email.slice(0, 160),
            phone: updated.phone,
            defaultAddress: updated.defaultAddress,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          showToast('Cloud profile saved');
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `users/${firebaseUser.uid}`
          );
        }
      }
    },
    [currentUser, firebaseUser, showToast]
  );

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
      if (firebaseUser) {
        await signOut(auth);
      }
      setCurrentUser(null);
      showToast('Signed out');
    } finally {
      setAuthBusy(false);
    }
  }, [firebaseUser, showToast]);

  const cartRestaurant = useMemo(() => {
    if (cartItems.length === 0) return null;
    return (
      RESTAURANTS.find((r) => r.id === cartItems[0].restaurantId) ?? null
    );
  }, [cartItems]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, entry) =>
          sum + (entry.item.price + entry.extraPrice) * entry.quantity,
        0
      ),
    [cartItems]
  );

  const activeOrder = useMemo(() => {
    if (activeOrderId) {
      return orders.find((o) => o.id === activeOrderId) ?? null;
    }
    return orders.find((o) => o.status !== 'delivered') ?? null;
  }, [orders, activeOrderId]);

  const handleAddToCart = useCallback(
    (newItem: CartItem, replaceExisting = false) => {
      setCartItems((prev) => {
        if (replaceExisting) return [newItem];
        const newChoicesKey = JSON.stringify(newItem.selectedChoices);
        const matchIdx = prev.findIndex(
          (entry) =>
            entry.restaurantId === newItem.restaurantId &&
            entry.item.id === newItem.item.id &&
            JSON.stringify(entry.selectedChoices) === newChoicesKey &&
            entry.specialNote === newItem.specialNote
        );
        if (matchIdx >= 0) {
          return prev.map((entry, idx) =>
            idx === matchIdx
              ? {...entry, quantity: entry.quantity + newItem.quantity}
              : entry
          );
        }
        return [...prev, newItem];
      });
      showToast(`Added ${newItem.quantity}x ${newItem.item.name} to cart`);
    },
    [showToast]
  );

  const handleQuickAddDish = useCallback(
    (restaurant: Restaurant, dish: MenuItem) => {
      const defaults: Record<string, string> = {};
      dish.options?.forEach((group) => {
        if (group.choices.length > 0) {
          defaults[group.label] = group.choices[0].name;
        }
      });

      const newCartItem: CartItem = {
        cartItemId: `${restaurant.id}-${dish.id}-${Date.now()}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        item: dish,
        quantity: 1,
        selectedChoices: defaults,
        extraPrice: 0,
        specialNote: '',
      };

      if (cartRestaurant && cartRestaurant.id !== restaurant.id) {
        setPendingQuickAddConflict({
          item: newCartItem,
          existingRestaurantName: cartRestaurant.name,
        });
        return;
      }

      handleAddToCart(newCartItem, false);
    },
    [cartRestaurant, handleAddToCart]
  );

  const handleUpdateQuantity = useCallback(
    (cartItemId: string, delta: number) => {
      setCartItems((prev) =>
        prev
          .map((item) =>
            item.cartItemId === cartItemId
              ? {...item, quantity: item.quantity + delta}
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const handleRemoveItem = useCallback((cartItemId: string) => {
    setCartItems((prev) =>
      prev.filter((item) => item.cartItemId !== cartItemId)
    );
  }, []);

  const createAndActivateOrder = useCallback(
    (params: {
      restaurant: Restaurant;
      items: CartItem[];
      tipAmount: number;
      dropoffAddress: string;
      dropoffNote: string;
      dropoffOption: 'Leave at door' | 'Meet at door' | 'Meet at lobby';
      discountAmount?: number;
      effectiveDeliveryFee?: number;
      initialStatus?: OrderStatus;
      initialProgress?: number;
    }) => {
      const subtotal = params.items.reduce(
        (sum, e) => sum + (e.item.price + e.extraPrice) * e.quantity,
        0
      );
      const deliveryFee =
        params.effectiveDeliveryFee ?? params.restaurant.deliveryFee;
      const serviceFee = Math.max(1.49, Number((subtotal * 0.08).toFixed(2)));
      const discount = params.discountAmount ?? 0;
      const total = Math.max(
        0,
        subtotal - discount + deliveryFee + serviceFee + params.tipAmount
      );
      const courier =
        SAMPLE_COURIERS[Math.floor(Math.random() * SAMPLE_COURIERS.length)];
      const orderId = `NE-${Math.floor(4000 + Math.random() * 5900)}`;

      const newOrder: OrderRecord = {
        id: orderId,
        orderType: 'food',
        pickupTitle: params.restaurant.name,
        pickupAddress: params.restaurant.address,
        pickupCoords: params.restaurant.coordinates,
        dropoffCoords: params.restaurant.defaultDropoff.coordinates,
        imageUrl: params.restaurant.imageUrl,
        restaurant: params.restaurant,
        items: params.items,
        subtotal,
        deliveryFee,
        serviceFee,
        tipAmount: params.tipAmount,
        total,
        dropoffAddress:
          params.dropoffAddress || params.restaurant.defaultDropoff.address,
        dropoffNote: params.dropoffNote,
        dropoffOption: params.dropoffOption,
        status: params.initialStatus ?? 'confirmed',
        courier,
        progress: params.initialProgress ?? 0,
        routePath: params.restaurant.routeWaypoints,
        placedAt: `Today · ${formatNowTime()}`,
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender: 'courier',
            text: `Hi! I'm ${courier.name}, assigned to deliver your ${params.restaurant.name} order.`,
            timestamp: formatNowTime(),
          },
        ],
      };

      setOrders((prev) => [newOrder, ...prev]);
      setActiveOrderId(orderId);
      setActiveView('tracker');
      void persistOrderToFirestore(newOrder);
      return newOrder;
    },
    [persistOrderToFirestore]
  );

  const handleDispatchPackage = useCallback(
    (payload: {
      cityLabel: string;
      pickupTitle: string;
      pickupAddress: string;
      pickupCoords: LatLngLiteral;
      dropoffAddress: string;
      dropoffCoords: LatLngLiteral;
      routeWaypoints: LatLngLiteral[];
      dropoffOption: 'Leave at door' | 'Meet at door' | 'Meet at lobby';
      dropoffNote: string;
      baseFare: number;
      fragileFee: number;
      serviceFee: number;
      tipAmount: number;
      total: number;
      packageDetails: PackageDeliveryDetails;
    }) => {
      const courier =
        SAMPLE_COURIERS[Math.floor(Math.random() * SAMPLE_COURIERS.length)];
      const orderId = `PKG-${Math.floor(4000 + Math.random() * 5900)}`;

      const newOrder: OrderRecord = {
        id: orderId,
        orderType: 'package',
        pickupTitle: payload.pickupTitle,
        pickupAddress: payload.pickupAddress,
        pickupCoords: payload.pickupCoords,
        dropoffCoords: payload.dropoffCoords,
        packageDetails: payload.packageDetails,
        items: [],
        subtotal: Number((payload.baseFare + payload.fragileFee).toFixed(2)),
        deliveryFee: 0,
        serviceFee: payload.serviceFee,
        tipAmount: payload.tipAmount,
        total: payload.total,
        dropoffAddress: payload.dropoffAddress,
        dropoffNote: payload.dropoffNote,
        dropoffOption: payload.dropoffOption,
        status: 'confirmed',
        courier,
        progress: 0,
        routePath: payload.routeWaypoints,
        placedAt: `Today · ${formatNowTime()}`,
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender: 'courier',
            text: `Hi ${payload.packageDetails.pickupContactName}! I'm ${courier.name}, heading to pick up your ${payload.packageDetails.packageSizeLabel.toLowerCase()}.`,
            timestamp: formatNowTime(),
          },
        ],
      };

      setOrders((prev) => [newOrder, ...prev]);
      setActiveOrderId(orderId);
      setActiveView('tracker');
      void persistOrderToFirestore(newOrder);
      showToast('Package courier dispatched! Tracking live.');
    },
    [persistOrderToFirestore, showToast]
  );

  const handlePlaceOrder = useCallback(
    (payload: {
      tipAmount: number;
      dropoffAddress: string;
      dropoffNote: string;
      dropoffOption: 'Leave at door' | 'Meet at door' | 'Meet at lobby';
      discountAmount: number;
      effectiveDeliveryFee: number;
    }) => {
      if (!cartRestaurant || cartItems.length === 0) return;
      createAndActivateOrder({
        restaurant: cartRestaurant,
        items: cartItems,
        tipAmount: payload.tipAmount,
        dropoffAddress: payload.dropoffAddress,
        dropoffNote: payload.dropoffNote,
        dropoffOption: payload.dropoffOption,
        discountAmount: payload.discountAmount,
        effectiveDeliveryFee: payload.effectiveDeliveryFee,
      });
      setCartItems([]);
      setAppliedPromoCode(null);
      setIsCartOpen(false);
      showToast('Order placed! Tracking your deliverer live.');
    },
    [cartRestaurant, cartItems, createAndActivateOrder, showToast]
  );

  const handleClaimPromo = useCallback(
    (offer: PromoOffer) => {
      setAppliedPromoCode(offer.code);
      if (offer.restaurantId) {
        const target = RESTAURANTS.find((r) => r.id === offer.restaurantId);
        if (target) {
          setSelectedRestaurant(target);
          setActiveView('storefront');
        }
      }
      showToast(`Promo code ${offer.code} applied to your checkout`);
    },
    [showToast]
  );

  const handleLaunchSampleOrder = useCallback(() => {
    const sampleRest = RESTAURANTS[0];
    createAndActivateOrder({
      restaurant: sampleRest,
      items: [
        {
          cartItemId: `sample-${Date.now()}`,
          restaurantId: sampleRest.id,
          restaurantName: sampleRest.name,
          item: sampleRest.menu[0],
          quantity: 1,
          selectedChoices: {
            Preparation: 'Classic Double',
            'Side Pairing': 'Sea Salt Shoestring Fries (+$3.95)',
          },
          extraPrice: 3.95,
          specialNote: 'Extra pickles on the side',
        },
      ],
      tipAmount: 4.5,
      dropoffAddress: sampleRest.defaultDropoff.address,
      dropoffNote: 'Front lobby call box #602',
      dropoffOption: 'Leave at door',
      initialStatus: 'en_route',
      initialProgress: 0.25,
    });
  }, [createAndActivateOrder]);

  // Live simulation loop for active delivery movement & automatic proximity alert
  useEffect(() => {
    const interval = setInterval(() => {
      setOrders((prevOrders) =>
        prevOrders.map((order) => {
          if (order.status === 'delivered') return order;

          if (order.status === 'confirmed') {
            return {...order, status: 'preparing'};
          }
          if (order.status === 'preparing') {
            return {
              ...order,
              status: 'picked_up',
              progress: 0.04,
              messages: [
                ...order.messages,
                {
                  id: `msg-pu-${Date.now()}`,
                  sender: 'courier',
                  text:
                    order.orderType === 'package'
                      ? `Picked up your package from ${order.pickupTitle}. En route to ${order.dropoffAddress}!`
                      : `Picked up your order from ${order.pickupTitle}. Heading your way!`,
                  timestamp: formatNowTime(),
                },
              ],
            };
          }

          const step = simulationSpeed === 3 ? 0.08 : 0.025;
          const nextProgress = Math.min(1, order.progress + step);
          const nextPos = interpolatePathPosition(
            order.routePath,
            nextProgress
          );
          const dist = haversineDistanceMiles(nextPos, order.dropoffCoords);

          let nextStatus: OrderStatus = 'en_route';
          const extraMessages = [...order.messages];

          if (nextProgress >= 1) {
            nextStatus = 'delivered';
            extraMessages.push({
              id: `msg-del-${Date.now()}`,
              sender: 'courier',
              text:
                order.orderType === 'package'
                  ? `Package delivered (${order.dropoffOption}). Thank you for shipping with Norna!`
                  : `Delivered (${order.dropoffOption}). Thank you for ordering with Norna Eats!`,
              timestamp: formatNowTime(),
            });
          } else if (dist <= 0.28 || nextProgress >= 0.78) {
            nextStatus = 'nearby';
            if (order.status !== 'nearby') {
              extraMessages.push({
                id: `msg-near-${Date.now()}`,
                sender: 'courier',
                text: "I'm just around the corner—less than 2 minutes away!",
                timestamp: formatNowTime(),
              });
            }
          }

          return {
            ...order,
            progress: nextProgress,
            status: nextStatus,
            messages: extraMessages,
          };
        })
      );
    }, 1500);

    return () => clearInterval(interval);
  }, [simulationSpeed]);

  // Persist completed status transitions to Firestore once per order
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    orders.forEach((order) => {
      if (
        order.status === 'delivered' &&
        order.id !== SEED_PAST_ORDER.id &&
        !syncedCompletedRef.current.has(order.id)
      ) {
        syncedCompletedRef.current.add(order.id);
        updateDoc(doc(db, 'orders', order.id), {
          status: 'delivered',
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Order may have been created before sign-in; ignore non-existent cloud docs
        });
      }
    });
  }, [orders, firebaseUser]);

  const handleUpdateRoutePath = useCallback(
    (orderId: string, path: LatLngLiteral[]) => {
      if (path.length < 2) return;
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? {...o, routePath: path} : o))
      );
    },
    []
  );

  const handleAddExtraTip = useCallback(
    (orderId: string, extraAmount: number) => {
      let updatedTip = 0;
      let updatedTotal = 0;

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          updatedTip = Number((o.tipAmount + extraAmount).toFixed(2));
          updatedTotal = Number((o.total + extraAmount).toFixed(2));
          return {
            ...o,
            tipAmount: updatedTip,
            total: updatedTotal,
            messages: [
              ...o.messages,
              {
                id: `msg-tip-${Date.now()}`,
                sender: 'courier',
                text: `Thank you so much for the extra $${extraAmount.toFixed(2)} tip! Really appreciate it.`,
                timestamp: formatNowTime(),
              },
            ],
          };
        })
      );

      if (
        firebaseUser &&
        firebaseUser.emailVerified &&
        orderId !== SEED_PAST_ORDER.id
      ) {
        updateDoc(doc(db, 'orders', orderId), {
          tipAmount: updatedTip,
          total: updatedTotal,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      showToast(`Added $${extraAmount.toFixed(2)} tip for your deliverer`);
    },
    [firebaseUser, showToast]
  );

  const handleSendMessage = useCallback((orderId: string, text: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              messages: [
                ...o.messages,
                {
                  id: `msg-c-${Date.now()}`,
                  sender: 'customer',
                  text,
                  timestamp: formatNowTime(),
                },
                {
                  id: `msg-r-${Date.now() + 1}`,
                  sender: 'courier',
                  text: 'Got it, thanks for the update! See you soon.',
                  timestamp: formatNowTime(),
                },
              ],
            }
          : o
      )
    );
  }, []);

  const handleRateOrder = useCallback(
    (orderId: string, rating: number) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? {...o, customerRating: rating} : o
        )
      );
      if (
        firebaseUser &&
        firebaseUser.emailVerified &&
        orderId !== SEED_PAST_ORDER.id
      ) {
        updateDoc(doc(db, 'orders', orderId), {
          customerRating: rating,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast(`Rated delivery ${rating}/5 stars`);
    },
    [firebaseUser, showToast]
  );

  const handleSimulationControl = useCallback(
    (
      orderId: string,
      action: 'speed_1x' | 'speed_3x' | 'jump_near' | 'mark_delivered'
    ) => {
      if (action === 'speed_1x') {
        setSimulationSpeed(1);
        return;
      }
      if (action === 'speed_3x') {
        setSimulationSpeed(3);
        return;
      }

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          if (action === 'jump_near') {
            return {
              ...o,
              status: 'nearby',
              progress: 0.84,
              messages: [
                ...o.messages,
                {
                  id: `msg-jnear-${Date.now()}`,
                  sender: 'courier',
                  text: 'Just pulled onto your block—arriving in about 1 minute!',
                  timestamp: formatNowTime(),
                },
              ],
            };
          }
          return {
            ...o,
            status: 'delivered',
            progress: 1,
          };
        })
      );
    },
    []
  );

  const handleReorder = useCallback((order: OrderRecord) => {
    setCartItems(order.items);
    setDeliveryAddress(order.dropoffAddress);
    setIsCartOpen(true);
  }, []);

  // Gate initial launch behind full-viewport Sign In screen
  if (!currentUser) {
    if (!authReady) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="flex items-center gap-3 text-zinc-600 text-sm font-medium">
            <span className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white font-display font-bold text-sm">
              N
            </span>
            <span>Loading Norna Eats & Delivery...</span>
          </div>
        </div>
      );
    }

    return (
      <>
        <LoginView
          currentUser={null}
          authBusy={authBusy}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onLocalSignIn={handleLocalSignIn}
          onUpdateAccountProfile={handleUpdateAccountProfile}
          onSignOut={handleSignOut}
          onNavigate={setActiveView}
          defaultDeliveryAddress={deliveryAddress}
        />
        {toastMessage && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 bg-zinc-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg border border-zinc-800"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {isPromoBannerVisible && (
        <PromoBanner
          offer={PROMO_OFFERS[0]}
          appliedPromoCode={appliedPromoCode}
          onApplyCode={handleClaimPromo}
          onDismiss={() => setIsPromoBannerVisible(false)}
        />
      )}

      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        cartCount={cartCount}
        cartSubtotal={cartSubtotal}
        onOpenCart={() => setIsCartOpen(true)}
        hasActiveOrder={Boolean(activeOrder && activeOrder.status !== 'delivered')}
        currentUser={currentUser}
      />

      <div className="flex-1">
        {activeView === 'storefront' && (
          <StorefrontView
            restaurants={RESTAURANTS}
            sponsoredOffers={PROMO_OFFERS.slice(1, 3)}
            appliedPromoCode={appliedPromoCode}
            onClaimPromo={handleClaimPromo}
            onSelectRestaurant={setSelectedRestaurant}
            onQuickAddDish={handleQuickAddDish}
            cartItems={cartItems}
            onUpdateCartQuantity={handleUpdateQuantity}
            activeOrder={activeOrder}
            onOpenTracker={() => setActiveView('tracker')}
            onOpenPackages={() => setActiveView('packages')}
            deliveryAddress={deliveryAddress}
            onChangeDeliveryAddress={setDeliveryAddress}
          />
        )}

        {activeView === 'packages' && (
          <PackageDeliveryView
            currentUser={currentUser}
            defaultDeliveryAddress={deliveryAddress}
            onDispatchPackage={handleDispatchPackage}
          />
        )}

        {activeView === 'tracker' && (
          <OrderTrackerView
            activeOrder={activeOrder}
            quotaExceeded={quotaExceeded}
            onUpdateRoutePath={handleUpdateRoutePath}
            onAddExtraTip={handleAddExtraTip}
            onSendMessage={handleSendMessage}
            onRateOrder={handleRateOrder}
            onSimulationControl={handleSimulationControl}
            simulationSpeed={simulationSpeed}
            onLaunchSampleOrder={handleLaunchSampleOrder}
            onBackToRestaurants={() => setActiveView('storefront')}
            partnerOffer={PROMO_OFFERS[3]}
            appliedPromoCode={appliedPromoCode}
            onClaimPromo={handleClaimPromo}
          />
        )}

        {activeView === 'orders' && (
          <OrdersHistoryView
            orders={orders}
            onTrackOrder={(orderId) => {
              setActiveOrderId(orderId);
              setActiveView('tracker');
            }}
            onReorder={handleReorder}
            onBrowseRestaurants={() => setActiveView('storefront')}
            onSendPackage={() => setActiveView('packages')}
          />
        )}

        {activeView === 'login' && (
          <LoginView
            currentUser={currentUser}
            authBusy={authBusy}
            authError={authError}
            onGoogleSignIn={handleGoogleSignIn}
            onLocalSignIn={handleLocalSignIn}
            onUpdateAccountProfile={handleUpdateAccountProfile}
            onSignOut={handleSignOut}
            onNavigate={setActiveView}
            defaultDeliveryAddress={deliveryAddress}
          />
        )}
      </div>

      {/* Minimalist Footer */}
      <footer className="border-t border-zinc-200 bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p className="font-medium text-zinc-700">
            Norna Eats & Delivery · Food & Package Delivery
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('storefront')}
              className="hover:text-zinc-900"
            >
              Restaurants
            </button>
            <button
              type="button"
              onClick={() => setActiveView('packages')}
              className="hover:text-zinc-900"
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => setActiveView('tracker')}
              className="hover:text-zinc-900"
            >
              Live Map
            </button>
            <button
              type="button"
              onClick={() => setActiveView('orders')}
              className="hover:text-zinc-900"
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setActiveView('login')}
              className="hover:text-zinc-900"
            >
              {currentUser ? 'Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>

      {/* Menu Modal */}
      {selectedRestaurant && (
        <RestaurantMenuModal
          restaurant={selectedRestaurant}
          onClose={() => setSelectedRestaurant(null)}
          onAddToCart={handleAddToCart}
          cartItems={cartItems}
          onUpdateCartQuantity={handleUpdateQuantity}
          onOpenCart={() => setIsCartOpen(true)}
          existingCartRestaurantId={cartRestaurant?.id ?? null}
          existingCartRestaurantName={cartRestaurant?.name ?? null}
        />
      )}

      {/* Quick-Add Cart Conflict Dialog */}
      {pendingQuickAddConflict && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Replace existing cart"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-display font-bold text-zinc-900">
              Start a new cart?
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Your cart currently has items from{' '}
              <span className="font-semibold text-zinc-900">
                {pendingQuickAddConflict.existingRestaurantName}
              </span>
              . Replace them with{' '}
              <span className="font-semibold text-zinc-900">
                {pendingQuickAddConflict.item.item.name}
              </span>{' '}
              from{' '}
              <span className="font-semibold text-zinc-900">
                {pendingQuickAddConflict.item.restaurantName}
              </span>
              ?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingQuickAddConflict(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddToCart(pendingQuickAddConflict.item, true);
                  setPendingQuickAddConflict(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
              >
                Replace Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Cart & Tipping Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        restaurant={cartRestaurant}
        deliveryAddress={deliveryAddress}
        onChangeDeliveryAddress={setDeliveryAddress}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCartItems([])}
        promoOffers={PROMO_OFFERS}
        appliedPromoCode={appliedPromoCode}
        onApplyPromoCode={setAppliedPromoCode}
        onPlaceOrder={handlePlaceOrder}
      />

      {/* Non-intrusive Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-zinc-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg border border-zinc-800"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

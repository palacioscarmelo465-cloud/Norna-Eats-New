import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import {FormEvent, useEffect, useState} from 'react';
import {AppUserAccount, AppView} from '../types/delivery';
import {FoodImage} from './FoodImage';

interface LoginViewProps {
  currentUser: AppUserAccount | null;
  authBusy: boolean;
  authError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onLocalSignIn: (params: {
    displayName: string;
    email: string;
    defaultAddress: string;
  }) => void;
  onUpdateAccountProfile: (params: {
    displayName: string;
    phone: string;
    defaultAddress: string;
    savedCity: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (view: AppView) => void;
  defaultDeliveryAddress: string;
}

const CITY_OPTIONS = [
  'Austin, TX',
  'New York, NY',
  'Los Angeles, CA',
  'Chicago, IL',
  'Boston, MA',
];

export function LoginView({
  currentUser,
  authBusy,
  authError,
  onGoogleSignIn,
  onLocalSignIn,
  onUpdateAccountProfile,
  onSignOut,
  onNavigate,
  defaultDeliveryAddress,
}: LoginViewProps) {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editName, setEditName] = useState(currentUser?.displayName ?? '');
  const [editPhone, setEditPhone] = useState(currentUser?.phone ?? '');
  const [editAddress, setEditAddress] = useState(
    currentUser?.defaultAddress ?? defaultDeliveryAddress
  );
  const [editCity, setEditCity] = useState(
    currentUser?.savedCity ?? 'Austin, TX'
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setEditName(currentUser.displayName);
      setEditPhone(currentUser.phone);
      setEditAddress(currentUser.defaultAddress || defaultDeliveryAddress);
      setEditCity(currentUser.savedCity || 'Austin, TX');
    }
  }, [currentUser, defaultDeliveryAddress]);

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (authTab === 'signup' && fullName.trim().length < 2) {
      setFormError('Please enter your full name to create an account.');
      return;
    }

    const derivedName =
      authTab === 'signup'
        ? fullName.trim()
        : trimmedEmail
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());

    onLocalSignIn({
      displayName: derivedName || 'Norna Customer',
      email: trimmedEmail,
      defaultAddress: defaultDeliveryAddress,
    });
  };

  const handleDemoCustomerSignIn = () => {
    onLocalSignIn({
      displayName: 'Sarah Jenkins',
      email: 'sarah.jenkins@nornaeats.com',
      defaultAddress: defaultDeliveryAddress,
    });
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser || !editName.trim()) return;
    setIsSavingProfile(true);
    try {
      await onUpdateAccountProfile({
        displayName: editName.trim(),
        phone: editPhone.trim(),
        defaultAddress: editAddress.trim() || defaultDeliveryAddress,
        savedCity: editCity,
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Signed-In Customer Profile Management View
  if (currentUser) {
    const initials = currentUser.displayName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {currentUser.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border border-zinc-200 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-red-600 text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                {initials || 'NE'}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-red-600">
                {currentUser.authMode === 'google'
                  ? 'Google Account · Cloud Synced'
                  : 'Customer Session · Local Device'}
              </p>
              <h1 className="text-2xl font-display font-bold text-zinc-900 truncate mt-0.5">
                {currentUser.displayName}
              </h1>
              <p className="text-xs text-zinc-500 truncate mt-0.5">
                {currentUser.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            disabled={authBusy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Saved Delivery Preferences */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-display font-bold text-zinc-900">
              Saved Delivery Profile
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-zinc-600"
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-medium text-zinc-600"
                >
                  Contact Phone
                </label>
                <div className="relative">
                  <Phone
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-phone"
                    type="tel"
                    placeholder="(512) 555-0190"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-city"
                  className="block text-xs font-medium text-zinc-600"
                >
                  Preferred US Hub
                </label>
                <select
                  id="profile-city"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  {CITY_OPTIONS.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-address"
                className="block text-xs font-medium text-zinc-600"
              >
                Default Delivery Street Address
              </label>
              <div className="relative">
                <MapPin
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="profile-address"
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {isSavingProfile ? 'Saving...' : 'Save Account Details'}
              </button>
            </div>
          </form>

          {/* Quick Actions Card */}
          <aside className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-display font-bold text-zinc-900">
              Quick Actions
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Your saved delivery address automatically fills restaurant checkouts
              and package dropoffs.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('storefront')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 hover:border-red-600 hover:bg-red-50/40 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <ShoppingBag className="w-4 h-4 text-red-600" />
                  Order Food Delivery
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('packages')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 hover:border-red-600 hover:bg-red-50/40 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <Package className="w-4 h-4 text-red-600" />
                  Send a Package
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 hover:border-red-600 hover:bg-red-50/40 text-left transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <Navigation className="w-4 h-4 text-red-600" />
                  View Orders & Receipts
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
          </aside>
        </div>
      </main>
    );
  }

  // Full-Viewport Opening Sign-In Gate
  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Editorial Red & Culinary Brand Panel */}
      <section className="lg:col-span-6 relative bg-zinc-950 text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between overflow-hidden min-h-[320px] lg:min-h-screen">
        <FoodImage
          src="/src/assets/images/hero_american_feast_1796400290265.jpg"
          alt="Norna Eats & Delivery signature American smash burger meal"
          className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-red-950/90 via-zinc-950/75 to-zinc-950/95"
        />

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-display font-bold text-base shadow-sm">
              N
            </span>
            <div>
              <span className="block font-display font-bold text-lg tracking-tight leading-none">
                Norna Eats
              </span>
              <span className="block text-[11px] text-red-300 mt-0.5 tracking-wide">
                Food & Express Package Delivery
              </span>
            </div>
          </div>
          <span className="text-xs text-zinc-300 hidden sm:inline">
            Austin · NYC · LA · Chicago · Boston
          </span>
        </div>

        {/* Center Brand Headline */}
        <div className="relative z-10 my-10 lg:my-auto max-w-lg space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-red-400">
            On-Demand Local Courier
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight leading-[1.1] text-balance">
            Hot neighborhood kitchens & same-hour parcels, delivered live.
          </h1>
          <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-md">
            Order from top American kitchens or book a point-to-point parcel
            courier with real-time Google Maps tracking and 100% direct driver
            tips.
          </p>
        </div>

        {/* Bottom 2 Minimalist Service Cards */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-4 flex items-start gap-3">
            <span className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">Food Delivery</p>
              <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                Curated burgers, Texas brisket, sourdough pizza & bowls
              </p>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-4 flex items-start gap-3">
            <span className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">
                Package Express
              </p>
              <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                Fast door-to-door courier pickup for boxes, keys & gear
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Clean Minimalist Sign-In Container */}
      <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-zinc-50 lg:bg-white">
        <div className="w-full max-w-md bg-white border border-zinc-200 lg:border-0 rounded-2xl p-6 sm:p-8 lg:p-0 space-y-6 shadow-xs lg:shadow-none">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-zinc-900">
              {authTab === 'signin'
                ? 'Sign in to Norna Eats'
                : 'Create your account'}
            </h2>
            <p className="text-sm text-zinc-500">
              {authTab === 'signin'
                ? 'Sign in to browse restaurants, send packages, and track couriers live.'
                : 'Join in seconds for neighborhood food delivery and express parcel dropoff.'}
            </p>
          </div>

          {/* Clean Rectangular Mode Tabs */}
          <div
            role="tablist"
            aria-label="Account access mode"
            className="grid grid-cols-2 bg-zinc-100 p-1 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signin'}
              onClick={() => {
                setAuthTab('signin');
                setFormError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                authTab === 'signin'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signup'}
              onClick={() => {
                setAuthTab('signup');
                setFormError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                authTab === 'signup'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Primary Google Sign-In */}
          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            disabled={authBusy}
            className="w-full py-3 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 active:bg-zinc-100 text-zinc-900 text-sm font-semibold flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64C4.57 19.73 8.01 22 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.3 13.75A5.98 5.98 0 0 1 5.99 12c0-.61.11-1.2.31-1.75V7.61H2.89A9.99 9.99 0 0 0 2 12c0 1.61.39 3.13 1.09 4.39l3.21-2.64z"
              />
              <path
                fill="#FBBC05"
                d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.99 14.74 2 12 2 8.01 2 4.57 4.27 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
              />
            </svg>
            <span>
              {authBusy ? 'Connecting Google...' : 'Continue with Google'}
            </span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-zinc-200" />
            <span className="px-3 text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
              or with email
            </span>
            <div className="flex-1 border-t border-zinc-200" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {authTab === 'signup' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-fullname"
                  className="block text-xs font-medium text-zinc-700"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-zinc-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {(formError || authError) && (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
              >
                {formError || authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <span>
                {authTab === 'signin'
                  ? 'Sign In to Continue'
                  : 'Create Account & Continue'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="pt-2 border-t border-zinc-200 flex items-center justify-between gap-4 text-xs">
            <span className="text-zinc-500 flex items-center gap-1.5">
              <ShieldCheck
                className="w-3.5 h-3.5 text-zinc-400 shrink-0"
                aria-hidden="true"
              />
              <span>Instant demo preview?</span>
            </span>
            <button
              type="button"
              onClick={handleDemoCustomerSignIn}
              className="font-semibold text-red-600 hover:text-red-700 whitespace-nowrap"
            >
              Sign in as Demo User
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

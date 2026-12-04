import {
  ArrowLeftRight,
  Clock,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  User,
} from 'lucide-react';
import {FormEvent, useMemo, useState} from 'react';
import {
  PACKAGE_CATEGORIES,
  PACKAGE_CITY_PRESETS,
  PACKAGE_SIZE_TIERS,
} from '../data/packages';
import {haversineDistanceMiles} from '../data/restaurants';
import {
  AppUserAccount,
  PackageCategory,
  PackageDeliveryDetails,
  PackageSizeId,
} from '../types/delivery';

interface PackageDeliveryViewProps {
  currentUser: AppUserAccount | null;
  defaultDeliveryAddress: string;
  onDispatchPackage: (payload: {
    cityLabel: string;
    pickupTitle: string;
    pickupAddress: string;
    pickupCoords: {lat: number; lng: number};
    dropoffAddress: string;
    dropoffCoords: {lat: number; lng: number};
    routeWaypoints: {lat: number; lng: number}[];
    dropoffOption: 'Leave at door' | 'Meet at door' | 'Meet at lobby';
    dropoffNote: string;
    baseFare: number;
    fragileFee: number;
    serviceFee: number;
    tipAmount: number;
    total: number;
    packageDetails: PackageDeliveryDetails;
  }) => void;
}

const TIP_PRESETS = [2, 4, 6];

export function PackageDeliveryView({
  currentUser,
  defaultDeliveryAddress,
  onDispatchPackage,
}: PackageDeliveryViewProps) {
  const [selectedHubIndex, setSelectedHubIndex] = useState(0);
  const preset = PACKAGE_CITY_PRESETS[selectedHubIndex];

  const [pickupAddress, setPickupAddress] = useState(preset.pickupAddress);
  const [dropoffAddress, setDropoffAddress] = useState(
    defaultDeliveryAddress || preset.dropoffAddress
  );
  const [pickupCoords, setPickupCoords] = useState(preset.pickupCoords);
  const [dropoffCoords, setDropoffCoords] = useState(preset.dropoffCoords);
  const [routeWaypoints, setRouteWaypoints] = useState(preset.routeWaypoints);
  const [swapped, setSwapped] = useState(false);

  const [pickupContactName, setPickupContactName] = useState(
    currentUser?.displayName || 'Alex Morgan'
  );
  const [pickupContactPhone, setPickupContactPhone] = useState(
    currentUser?.phone || '(512) 555-0134'
  );
  const [dropoffContactName, setDropoffContactName] = useState('Jordan Reed');
  const [dropoffContactPhone, setDropoffContactPhone] =
    useState('(512) 555-0182');

  const [packageSize, setPackageSize] =
    useState<PackageSizeId>('small_envelope');
  const [category, setCategory] = useState<PackageCategory>('Documents & Keys');
  const [fragile, setFragile] = useState(false);
  const [dropoffOption, setDropoffOption] = useState<
    'Leave at door' | 'Meet at door' | 'Meet at lobby'
  >('Meet at door');
  const [instructions, setInstructions] = useState(
    'Call or message on arrival at main entrance.'
  );

  const [tipPreset, setTipPreset] = useState<number | 'custom'>(4);
  const [customTip, setCustomTip] = useState('');

  const handleSelectCityHub = (idx: number) => {
    const next = PACKAGE_CITY_PRESETS[idx];
    setSelectedHubIndex(idx);
    setSwapped(false);
    setPickupAddress(next.pickupAddress);
    setDropoffAddress(next.dropoffAddress);
    setPickupCoords(next.pickupCoords);
    setDropoffCoords(next.dropoffCoords);
    setRouteWaypoints(next.routeWaypoints);
  };

  const handleSwapEndpoints = () => {
    setSwapped((prev) => !prev);
    setPickupAddress(dropoffAddress);
    setDropoffAddress(pickupAddress);
    setPickupCoords(dropoffCoords);
    setDropoffCoords(pickupCoords);
    setRouteWaypoints([...routeWaypoints].reverse());
  };

  const selectedTier = useMemo(
    () =>
      PACKAGE_SIZE_TIERS.find((t) => t.id === packageSize) ??
      PACKAGE_SIZE_TIERS[0],
    [packageSize]
  );

  const distanceMiles = useMemo(
    () => Math.max(0.6, haversineDistanceMiles(pickupCoords, dropoffCoords)),
    [pickupCoords, dropoffCoords]
  );

  const distanceSurcharge = Number((distanceMiles * 0.85).toFixed(2));
  const baseFare = Number(
    (selectedTier.baseFare + distanceSurcharge).toFixed(2)
  );
  const fragileFee = fragile ? 1.5 : 0;
  const serviceFee = Number(Math.max(1.49, baseFare * 0.1).toFixed(2));

  const tipAmount = useMemo(() => {
    if (tipPreset === 'custom') {
      const parsed = parseFloat(customTip);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    }
    return tipPreset;
  }, [tipPreset, customTip]);

  const total = Number(
    (baseFare + fragileFee + serviceFee + tipAmount).toFixed(2)
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pickupAddress.trim() || !dropoffAddress.trim()) return;

    const pickupLabel = swapped ? preset.dropoffLabel : preset.pickupLabel;

    onDispatchPackage({
      cityLabel: preset.city,
      pickupTitle: `Package Pickup · ${pickupLabel}`,
      pickupAddress: pickupAddress.trim(),
      pickupCoords,
      dropoffAddress: dropoffAddress.trim(),
      dropoffCoords,
      routeWaypoints,
      dropoffOption,
      dropoffNote: instructions.trim() || 'Handle parcel with care.',
      baseFare,
      fragileFee,
      serviceFee,
      tipAmount,
      total,
      packageDetails: {
        packageSize: selectedTier.id,
        packageSizeLabel: selectedTier.label,
        maxWeightLbs: selectedTier.maxWeightLbs,
        category,
        fragile,
        cityLabel: preset.city,
        pickupContactName: pickupContactName.trim() || 'Sender',
        pickupContactPhone: pickupContactPhone.trim() || '(512) 555-0100',
        dropoffContactName: dropoffContactName.trim() || 'Recipient',
        dropoffContactPhone: dropoffContactPhone.trim() || '(512) 555-0199',
        instructions: instructions.trim(),
      },
    });
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Intro */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-red-600 uppercase tracking-wide">
            Norna Express Courier
          </p>
          <h1 className="text-3xl font-display font-bold tracking-tight text-zinc-900">
            Send a package across town
          </h1>
          <p className="text-sm text-zinc-600 max-w-2xl">
            Same-hour courier pickup for keys, documents, electronics, and
            everyday parcels with live Google Maps tracking and direct driver
            tipping.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {PACKAGE_CITY_PRESETS.map((hub, idx) => (
            <button
              key={hub.city}
              type="button"
              onClick={() => handleSelectCityHub(idx)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedHubIndex === idx
                  ? 'bg-red-600 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {hub.city}
            </button>
          ))}
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Route + Contacts + Package Specs */}
        <div className="lg:col-span-7 space-y-6">
          {/* Pickup & Dropoff Route Card */}
          <section className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-600" aria-hidden="true" />
                <h2 className="text-base font-display font-bold text-zinc-900">
                  Pickup & Dropoff Route
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSwapEndpoints}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap Addresses</span>
              </button>
            </div>

            {/* Pickup Section */}
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3">
              <p className="text-xs font-semibold text-zinc-900">
                1. Pickup Location
              </p>
              <input
                type="text"
                required
                aria-label="Pickup street address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <User
                    className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    aria-label="Sender name"
                    placeholder="Sender name"
                    value={pickupContactName}
                    onChange={(e) => setPickupContactName(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <input
                  type="tel"
                  required
                  aria-label="Sender phone"
                  placeholder="Sender phone"
                  value={pickupContactPhone}
                  onChange={(e) => setPickupContactPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            </div>

            {/* Dropoff Section */}
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3">
              <p className="text-xs font-semibold text-zinc-900">
                2. Dropoff Destination
              </p>
              <input
                type="text"
                required
                aria-label="Dropoff street address"
                value={dropoffAddress}
                onChange={(e) => setDropoffAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-zinc-200 bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <User
                    className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    aria-label="Recipient name"
                    placeholder="Recipient name"
                    value={dropoffContactName}
                    onChange={(e) => setDropoffContactName(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <input
                  type="tel"
                  required
                  aria-label="Recipient phone"
                  placeholder="Recipient phone"
                  value={dropoffContactPhone}
                  onChange={(e) => setDropoffContactPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {(['Meet at door', 'Leave at door', 'Meet at lobby'] as const).map(
                  (opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDropoffOption(opt)}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                        dropoffOption === opt
                          ? 'border-red-600 bg-red-50 text-red-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      {opt}
                    </button>
                  )
                )}
              </div>

              <input
                type="text"
                aria-label="Courier delivery instructions"
                placeholder="Gate code, floor number, or handoff notes..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </section>

          {/* Package Size & Category Card */}
          <section className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-red-600" aria-hidden="true" />
              <h2 className="text-base font-display font-bold text-zinc-900">
                Package Size & Item Type
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PACKAGE_SIZE_TIERS.map((tier) => {
                const isSelected = packageSize === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setPackageSize(tier.id)}
                    className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'border-red-600 bg-red-50/60'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-display font-bold text-zinc-900">
                        {tier.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 leading-snug">
                        {tier.dimensions}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-zinc-200/70 flex items-center justify-between text-xs font-semibold tabular-nums">
                      <span className="text-zinc-600">
                        Max {tier.maxWeightLbs} lbs
                      </span>
                      <span className="text-red-600">
                        ${tier.baseFare.toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-700">Item Category</p>
              <div className="flex flex-wrap gap-2">
                {PACKAGE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      category === cat
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
              <input
                type="checkbox"
                checked={fragile}
                onChange={(e) => setFragile(e.target.checked)}
                className="mt-0.5 rounded border-zinc-300 text-red-600 focus:ring-red-600"
              />
              <div className="flex-1 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-xs font-semibold text-zinc-900">
                    Fragile Item Handling
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    Extra upright protection for glass, laptops, or cakes
                  </span>
                </div>
                <span className="text-xs font-semibold text-zinc-900 tabular-nums shrink-0">
                  +$1.50
                </span>
              </div>
            </label>
          </section>
        </div>

        {/* Right: Sticky Summary, Courier Tip & Dispatch */}
        <aside className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-100">
            <div>
              <p className="text-xs font-medium text-red-600">
                Express Courier Quote
              </p>
              <h2 className="text-lg font-display font-bold text-zinc-900 mt-0.5">
                {selectedTier.label} · {category}
              </h2>
              <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                Est. {distanceMiles.toFixed(1)} mi · Pickup in 8–12 min
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
              <Clock className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
              20–30m
            </span>
          </div>

          {/* Route Snippet */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <span className="font-semibold text-red-600 w-14 shrink-0">
                From:
              </span>
              <span className="text-zinc-800 truncate">{pickupAddress}</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-semibold text-zinc-900 w-14 shrink-0">
                To:
              </span>
              <span className="text-zinc-800 truncate">{dropoffAddress}</span>
            </div>
          </div>

          {/* Tip Your Courier */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                Tip your deliverer
              </span>
              <span className="text-[11px] text-zinc-500">
                100% goes to courier
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {TIP_PRESETS.map((amt) => {
                const isSelected = tipPreset === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTipPreset(amt)}
                    className={`py-2 rounded-lg border text-xs font-semibold transition-colors tabular-nums ${
                      isSelected
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-300'
                    }`}
                  >
                    ${amt}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setTipPreset('custom')}
                className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  tipPreset === 'custom'
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-300'
                }`}
              >
                Custom
              </button>
            </div>
            {tipPreset === 'custom' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="Enter tip amount"
                  value={customTip}
                  onChange={(e) => setCustomTip(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            )}
          </div>

          {/* Itemized Breakdown */}
          <div className="space-y-2 pt-3 border-t border-zinc-100 text-xs text-zinc-600">
            <div className="flex justify-between">
              <span>
                Courier Base ({selectedTier.label} · {distanceMiles.toFixed(1)}{' '}
                mi)
              </span>
              <span className="tabular-nums">${baseFare.toFixed(2)}</span>
            </div>
            {fragile && (
              <div className="flex justify-between">
                <span>Fragile Item Handling</span>
                <span className="tabular-nums">${fragileFee.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Platform & Coverage Fee</span>
              <span className="tabular-nums">${serviceFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Courier Tip</span>
              <span className="tabular-nums font-semibold text-red-600">
                ${tipAmount.toFixed(2)}
              </span>
            </div>
            <div className="pt-2.5 border-t border-zinc-200 flex justify-between text-sm font-bold text-zinc-900">
              <span>Total</span>
              <span className="tabular-nums">${total.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-sm font-semibold transition-colors tabular-nums"
          >
            Request Package Courier · ${total.toFixed(2)}
          </button>

          <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
            <ShieldCheck
              className="w-3.5 h-3.5 text-zinc-400 shrink-0"
              aria-hidden="true"
            />
            <span>Live GPS route tracking & masked courier messaging included</span>
          </p>
        </aside>
      </form>
    </main>
  );
}

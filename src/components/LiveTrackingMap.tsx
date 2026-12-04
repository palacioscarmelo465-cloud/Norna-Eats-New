import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {Car, Home, Navigation, Package, Store} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {haversineDistanceMiles} from '../data/restaurants';
import {CourierProfile, LatLngLiteral, OrderStatus} from '../types/delivery';

interface LiveTrackingMapProps {
  orderId: string;
  restaurantName: string;
  restaurantCoords: LatLngLiteral;
  dropoffAddress: string;
  dropoffCoords: LatLngLiteral;
  courier: CourierProfile;
  courierPosition: LatLngLiteral;
  routePath: LatLngLiteral[];
  onRoutePathResolved: (path: LatLngLiteral[]) => void;
  status: OrderStatus;
  distanceMiles: number;
  etaMinutes: number;
  isNearby: boolean;
  quotaExceeded: boolean;
  isPackage?: boolean;
}

function useAdvancedMarkerAnchor() {
  const [marker, setMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const refCallback = useCallback(
    (m: google.maps.marker.AdvancedMarkerElement | null) => {
      setMarker(m);
    },
    []
  );
  return [refCallback, marker] as const;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

interface RouteLayerProps {
  orderId: string;
  origin: LatLngLiteral;
  destination: LatLngLiteral;
  fallbackPath: LatLngLiteral[];
  isNearby: boolean;
  onRoutePathResolved: (path: LatLngLiteral[]) => void;
}

function RouteLayer({
  orderId,
  origin,
  destination,
  fallbackPath,
  isNearby,
  onRoutePathResolved,
}: RouteLayerProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const proximityCircleRef = useRef<google.maps.Circle | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const fallbackPathRef = useRef(fallbackPath);
  const onRouteResolvedRef = useRef(onRoutePathResolved);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    fallbackPathRef.current = fallbackPath;
    onRouteResolvedRef.current = onRoutePathResolved;
  });

  const originKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}`;
  const destKey = `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;

  useEffect(() => {
    if (!map || !mapsLib) return;

    const drawFallback = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      const fallbackLine = new mapsLib.Polyline({
        path: fallbackPathRef.current,
        strokeColor: '#dc2626',
        strokeOpacity: 0.85,
        strokeWeight: 5,
        map,
      });
      polylinesRef.current = [fallbackLine];

      if (coreLib) {
        const bounds = new coreLib.LatLngBounds();
        fallbackPathRef.current.forEach((pt) => bounds.extend(pt));
        map.fitBounds(bounds, 56);
      }
    };

    if (!routesLib) {
      drawFallback();
      return;
    }

    const requestKey = `${orderId}:${originKey}->${destKey}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          drawFallback();
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#dc2626',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 56);
        }

        if (primaryRoute.path && primaryRoute.path.length > 1) {
          const decoded: LatLngLiteral[] = primaryRoute.path.map((pt) => {
            const raw = pt as unknown as {
              lat: number | (() => number);
              lng: number | (() => number);
            };
            return {
              lat: typeof raw.lat === 'function' ? raw.lat() : Number(raw.lat),
              lng: typeof raw.lng === 'function' ? raw.lng() : Number(raw.lng),
            };
          });
          onRouteResolvedRef.current(decoded);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('429') ||
          msg.includes('OVER_QUERY_LIMIT')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        drawFallback();
      });

    return () => {
      cancelled = true;
    };
  }, [map, coreLib, mapsLib, routesLib, orderId, originKey, destKey]);

  // Proximity geofence ring around dropoff when deliverer is nearby
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (proximityCircleRef.current) {
      proximityCircleRef.current.setMap(null);
      proximityCircleRef.current = null;
    }
    if (isNearby) {
      proximityCircleRef.current = new mapsLib.Circle({
        map,
        center: destinationRef.current,
        radius: 360,
        fillColor: '#dc2626',
        fillOpacity: 0.1,
        strokeColor: '#dc2626',
        strokeOpacity: 0.45,
        strokeWeight: 1.5,
      });
    }
  }, [map, mapsLib, isNearby, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      if (proximityCircleRef.current) {
        proximityCircleRef.current.setMap(null);
        proximityCircleRef.current = null;
      }
    };
  }, []);

  return null;
}

function MapStatusAndContent(props: LiveTrackingMapProps) {
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();

  const [restaurantMarkerRef, restaurantMarker] = useAdvancedMarkerAnchor();
  const [dropoffMarkerRef, dropoffMarker] = useAdvancedMarkerAnchor();
  const [courierMarkerRef, courierMarker] = useAdvancedMarkerAnchor();
  const [activeInfo, setActiveInfo] = useState<
    'restaurant' | 'dropoff' | 'courier' | null
  >(null);

  const center = useMemo(
    () => ({
      lat: (props.restaurantCoords.lat + props.dropoffCoords.lat) / 2,
      lng: (props.restaurantCoords.lng + props.dropoffCoords.lng) / 2,
    }),
    [props.restaurantCoords, props.dropoffCoords]
  );

  if (
    props.quotaExceeded ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return <FallbackRouteCanvas {...props} />;
  }

  return (
    <div className="relative w-full h-[460px] lg:h-[540px] bg-zinc-100 rounded-2xl overflow-hidden border border-zinc-200">
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-zinc-50 text-xs font-medium text-zinc-500">
          Loading live delivery map...
        </div>
      )}
      <GoogleMap
        defaultCenter={center}
        defaultZoom={14}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{width: '100%', height: '100%'}}
      >
        <RouteLayer
          orderId={props.orderId}
          origin={props.restaurantCoords}
          destination={props.dropoffCoords}
          fallbackPath={props.routePath}
          isNearby={props.isNearby}
          onRoutePathResolved={props.onRoutePathResolved}
        />

        {/* Restaurant Pickup Pin */}
        <AdvancedMarker
          ref={restaurantMarkerRef}
          position={props.restaurantCoords}
          title={props.restaurantName}
          onClick={() => setActiveInfo('restaurant')}
        >
          <div className="w-9 h-9 rounded-full bg-white border-2 border-red-600 shadow-md flex items-center justify-center text-red-600">
            {props.isPackage ? (
              <Package className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Store className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
        </AdvancedMarker>

        {/* Customer Dropoff Pin */}
        <AdvancedMarker
          ref={dropoffMarkerRef}
          position={props.dropoffCoords}
          title={props.dropoffAddress}
          onClick={() => setActiveInfo('dropoff')}
        >
          <div className="w-9 h-9 rounded-full bg-zinc-900 border-2 border-white shadow-md flex items-center justify-center text-white">
            <Home className="w-4 h-4" aria-hidden="true" />
          </div>
        </AdvancedMarker>

        {/* Live Courier Pin */}
        {props.status !== 'delivered' && (
          <AdvancedMarker
            ref={courierMarkerRef}
            position={props.courierPosition}
            title={`${props.courier.name} — Deliverer`}
            zIndex={20}
            onClick={() => setActiveInfo('courier')}
          >
            <div className="relative flex items-center justify-center">
              {props.isNearby && (
                <span className="absolute w-14 h-14 rounded-full bg-red-500/20 animate-ping" />
              )}
              <div className="w-11 h-11 rounded-full bg-red-600 border-[3px] border-white shadow-lg flex items-center justify-center text-white">
                <Car className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
          </AdvancedMarker>
        )}

        {activeInfo === 'restaurant' && restaurantMarker && (
          <InfoWindow
            anchor={restaurantMarker}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="p-1 text-xs">
              <p className="font-semibold text-zinc-900">
                {props.restaurantName}
              </p>
              <p className="text-zinc-500 mt-0.5">
                {props.isPackage ? 'Package pickup point' : 'Pickup kitchen'}
              </p>
            </div>
          </InfoWindow>
        )}

        {activeInfo === 'dropoff' && dropoffMarker && (
          <InfoWindow
            anchor={dropoffMarker}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="p-1 text-xs max-w-[200px]">
              <p className="font-semibold text-zinc-900">Your Dropoff</p>
              <p className="text-zinc-500 mt-0.5">{props.dropoffAddress}</p>
            </div>
          </InfoWindow>
        )}

        {activeInfo === 'courier' && courierMarker && (
          <InfoWindow
            anchor={courierMarker}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="p-1 text-xs">
              <p className="font-semibold text-zinc-900">
                {props.courier.name}
              </p>
              <p className="text-zinc-500 mt-0.5">
                {props.courier.vehicle} · {props.distanceMiles.toFixed(2)} mi
                away
              </p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Clean Floating Telemetry Card */}
      <MapOverlayHud
        isNearby={props.isNearby}
        status={props.status}
        distanceMiles={props.distanceMiles}
        etaMinutes={props.etaMinutes}
        courierName={props.courier.name}
      />
    </div>
  );
}

function MapOverlayHud({
  isNearby,
  status,
  distanceMiles,
  etaMinutes,
  courierName,
}: {
  isNearby: boolean;
  status: OrderStatus;
  distanceMiles: number;
  etaMinutes: number;
  courierName: string;
}) {
  const feetAway = Math.round(distanceMiles * 5280);
  const distanceLabel =
    distanceMiles < 0.2
      ? `${Math.max(50, feetAway)} ft away`
      : `${distanceMiles.toFixed(2)} mi away`;

  return (
    <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm bg-white/95 backdrop-blur-sm border border-zinc-200 rounded-xl p-3.5 shadow-md">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isNearby || status === 'delivered'
                ? 'bg-red-600 text-white'
                : 'bg-red-50 text-red-600'
            }`}
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-900 truncate">
              {status === 'delivered'
                ? 'Delivered at your door'
                : isNearby
                  ? `${courierName} is near you`
                  : `${courierName} is on the way`}
            </p>
            <p className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
              {status === 'delivered'
                ? 'Order complete'
                : `${distanceLabel} · ETA ${Math.max(1, Math.round(etaMinutes))} min`}
            </p>
          </div>
        </div>

        {status !== 'delivered' && (
          <div className="text-right shrink-0">
            <span className="block text-sm font-mono font-semibold text-red-600 tabular-nums">
              {Math.max(1, Math.round(etaMinutes))}m
            </span>
            <span className="block text-[10px] text-zinc-400 uppercase tracking-wide">
              ETA
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function FallbackRouteCanvas(props: LiveTrackingMapProps) {
  const pts = props.routePath.length >= 2 ? props.routePath : [props.restaurantCoords, props.dropoffCoords];
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(0.004, maxLat - minLat);
  const lngSpan = Math.max(0.004, maxLng - minLng);

  const project = (pt: LatLngLiteral) => {
    const x = 14 + ((pt.lng - minLng) / lngSpan) * 72;
    const y = 82 - ((pt.lat - minLat) / latSpan) * 64;
    return {x, y};
  };

  const projectedPts = pts.map(project);
  const svgPoints = projectedPts.map((p) => `${p.x},${p.y}`).join(' ');
  const startPt = project(props.restaurantCoords);
  const endPt = project(props.dropoffCoords);
  const courierPt = project(props.courierPosition);
  const dist = haversineDistanceMiles(props.courierPosition, props.dropoffCoords);

  return (
    <div className="relative w-full h-[460px] lg:h-[540px] bg-zinc-100 rounded-2xl overflow-hidden border border-zinc-200">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full bg-[#F4F4F5]"
        aria-label="Live delivery route map"
      >
        <defs>
          <pattern
            id="street-grid"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="0.35"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#street-grid)" />
        {props.isNearby && (
          <circle
            cx={endPt.x}
            cy={endPt.y}
            r="10"
            fill="rgba(220, 38, 38, 0.1)"
            stroke="rgba(220, 38, 38, 0.45)"
            strokeWidth="0.4"
          />
        )}
        <polyline
          points={svgPoints}
          fill="none"
          stroke="#DC2626"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={startPt.x}
          cy={startPt.y}
          r="2.1"
          fill="#FFFFFF"
          stroke="#DC2626"
          strokeWidth="0.7"
        />
        <circle
          cx={endPt.x}
          cy={endPt.y}
          r="2.1"
          fill="#18181B"
          stroke="#FFFFFF"
          strokeWidth="0.6"
        />
        {props.status !== 'delivered' && (
          <circle
            cx={courierPt.x}
            cy={courierPt.y}
            r="2.6"
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth="0.8"
          />
        )}
      </svg>

      <MapOverlayHud
        isNearby={props.isNearby}
        status={props.status}
        distanceMiles={dist}
        etaMinutes={props.etaMinutes}
        courierName={props.courier.name}
      />
    </div>
  );
}

export function LiveTrackingMap(props: LiveTrackingMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey || props.quotaExceeded) {
    return <FallbackRouteCanvas {...props} />;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="US"
      libraries={['marker', 'routes', 'maps']}
    >
      <MapStatusAndContent {...props} />
    </APIProvider>
  );
}

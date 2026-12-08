import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Bike,
  Car,
  Crosshair,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Search,
} from 'lucide-react';
import { CLINIC_INFO } from '../data/clinic';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { DoctorEmblem } from './DoctorEmblem';

type SupportedTravelMode = 'DRIVING' | 'TWO_WHEELER' | 'WALKING';

interface ResolvedOrigin {
  label: string;
  location: google.maps.LatLngLiteral;
}

interface ResolvedClinicPlace {
  location: google.maps.LatLngLiteral;
  formattedAddress: string;
  placeId?: string;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface ClinicDirectionsMapProps {
  compact?: boolean;
}

const TRAVEL_MODES: { id: SupportedTravelMode; label: string; icon: typeof Car }[] = [
  { id: 'DRIVING', label: 'Drive', icon: Car },
  { id: 'TWO_WHEELER', label: '2-Wheeler', icon: Bike },
  { id: 'WALKING', label: 'Walk', icon: Footprints },
];

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('429')
  );
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(millis: number): string {
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

/**
 * Resolves the clinic destination dynamically via Places API (New) searchByText
 * so coordinates always originate from Google Maps Platform rather than hardcoded values.
 * Reference: https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
function ClinicLocationResolver({
  onResolved,
  onError,
}: {
  onResolved: (place: ResolvedClinicPlace) => void;
  onError: (message: string) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const resolvedRef = useRef(false);
  const onResolvedRef = useRef(onResolved);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onResolvedRef.current = onResolved;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    if (!placesLib || !map || resolvedRef.current) return;
    resolvedRef.current = true;

    let cancelled = false;

    async function locateClinic() {
      if (!placesLib) return;
      try {
        const primary = await placesLib.Place.searchByText({
          textQuery:
            'Sri Venkateswara Arya Vysya Kalyana Mandapam, Chilakaluripet, Andhra Pradesh 522616',
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
          maxResultCount: 1,
        });

        let match = primary.places?.[0];

        if (!match?.location) {
          const fallback = await placesLib.Place.searchByText({
            textQuery: 'Chilakaluripet, Andhra Pradesh 522616',
            fields: ['displayName', 'formattedAddress', 'location', 'id'],
            maxResultCount: 1,
          });
          match = fallback.places?.[0];
        }

        if (cancelled) return;

        if (match?.location) {
          const coords: google.maps.LatLngLiteral = {
            lat: match.location.lat(),
            lng: match.location.lng(),
          };
          map?.setCenter(coords);
          map?.setZoom(16);
          onResolvedRef.current({
            location: coords,
            formattedAddress: match.formattedAddress || CLINIC_INFO.address,
            placeId: match.id,
          });
        } else {
          onErrorRef.current('Could not pinpoint the clinic address on the map.');
        }
      } catch (err: unknown) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Clinic place lookup failed:', err);
        onErrorRef.current('Unable to resolve clinic map pin right now.');
      }
    }

    void locateClinic();

    return () => {
      cancelled = true;
    };
  }, [placesLib, map]);

  return null;
}

/**
 * Computes and renders routes via modern Routes API (Route.computeRoutes + createPolylines).
 * Reference: https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
function ClinicRouteLayer({
  origin,
  destination,
  travelMode,
  onRouteSummary,
  onLoadingChange,
  onError,
}: {
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral | null;
  travelMode: SupportedTravelMode;
  onRouteSummary: (summary: RouteSummary | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (err: string | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onRouteSummaryRef = useRef(onRouteSummary);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onRouteSummaryRef.current = onRouteSummary;
    onLoadingChangeRef.current = onLoadingChange;
    onErrorRef.current = onError;
  });

  const originKey = origin ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}` : '';
  const destinationKey = destination
    ? `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
    : '';

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteSummaryRef.current(null);
      onErrorRef.current(null);
      onLoadingChangeRef.current(false);
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onLoadingChangeRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current!,
        destination: destinationRef.current!,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onErrorRef.current(null);
    onLoadingChangeRef.current(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);

        if (!routes || routes.length === 0) {
          onRouteSummaryRef.current(null);
          onErrorRef.current('No route found for this travel mode. Try switching to Drive.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#5300B7',
            strokeOpacity: 0.9,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 56);
        }

        onRouteSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current(false);
        onRouteSummaryRef.current(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error computing route to clinic:', err);
        onErrorRef.current('Unable to calculate route right now. Try opening Google Maps below.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function ClinicMarkerWithInfoWindow({
  clinicPlace,
  infoOpen,
  onToggleInfo,
}: {
  clinicPlace: ResolvedClinicPlace;
  infoOpen: boolean;
  onToggleInfo: (open: boolean) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={clinicPlace.location}
        title={CLINIC_INFO.clinicName}
        onClick={() => onToggleInfo(!infoOpen)}
      >
        <Pin background="#5300B7" borderColor="#3B0082" glyphColor="#FFFFFF" scale={1.15} />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => onToggleInfo(false)}>
          <div className="flex flex-col gap-1.5 p-1 font-body text-on-surface">
            <span className="font-headline text-title-md text-primary">
              {CLINIC_INFO.clinicName}
            </span>
            <span className="inline-flex items-center gap-1 text-body-sm text-on-surface-variant">
              <DoctorEmblem variant="light" className="w-5 h-5 shrink-0" />
              <span>{CLINIC_INFO.doctorFull}</span>
            </span>
            <span className="text-label-md text-on-surface-variant">
              {clinicPlace.formattedAddress}
            </span>
            <span className="font-mono text-label-md text-on-surface tabular-nums">
              Mon–Sat: {CLINIC_INFO.hoursWeekday}
            </span>
            <div className="flex flex-col gap-0.5 pt-0.5">
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center gap-1 font-mono text-label-md text-primary underline tabular-nums"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{CLINIC_INFO.phoneDisplay}</span>
              </a>
              <a
                href={CLINIC_INFO.alternatePhoneHref}
                className="inline-flex items-center gap-1 font-mono text-label-md text-primary underline tabular-nums"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Alt: {CLINIC_INFO.alternatePhoneDisplay}</span>
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function DirectionsControls({
  origin,
  onSelectOrigin,
  onClearOrigin,
  travelMode,
  onChangeTravelMode,
  routeSummary,
  routeLoading,
  routeError,
  clinicPlace,
}: {
  origin: ResolvedOrigin | null;
  onSelectOrigin: (next: ResolvedOrigin) => void;
  onClearOrigin: () => void;
  travelMode: SupportedTravelMode;
  onChangeTravelMode: (mode: SupportedTravelMode) => void;
  routeSummary: RouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  clinicPlace: ResolvedClinicPlace | null;
}) {
  const placesLib = useMapsLibrary('places');
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [searchInput, setSearchInput] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (!showDropdown) return;
    const isInside = (el: HTMLElement | null, event: Event) => {
      if (!el) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(el);
      return event.target instanceof Node ? el.contains(event.target) : false;
    };
    const handleOutsideEvent = (event: Event) => {
      if (!isInside(searchContainerRef.current, event)) {
        setShowDropdown(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDropdown(false);
      }
    };
    const handleWindowBlur = () => setShowDropdown(false);
    const handleVisibilityChange = () => {
      if (document.hidden) setShowDropdown(false);
    };
    window.addEventListener('pointerdown', handleOutsideEvent, true);
    window.addEventListener('mousedown', handleOutsideEvent, true);
    window.addEventListener('touchstart', handleOutsideEvent, true);
    window.addEventListener('focusin', handleOutsideEvent, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pointerdown', handleOutsideEvent, true);
      window.removeEventListener('mousedown', handleOutsideEvent, true);
      window.removeEventListener('touchstart', handleOutsideEvent, true);
      window.removeEventListener('focusin', handleOutsideEvent, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [showDropdown]);

  const { suggestions, isLoading: autocompleteLoading, resetSession } =
    useAutocompleteSuggestions(searchInput, ['in']);

  const handleSuggestionClick = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const predictionText = suggestion.placePrediction.text.text;
      const place = suggestion.placePrediction.toPlace();

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          onSelectOrigin({
            label: place.displayName || predictionText,
            location: {
              lat: place.location.lat(),
              lng: place.location.lng(),
            },
          });
          setSearchInput(predictionText);
          setShowDropdown(false);
          setGeoError(null);
          resetSession();
        }
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Origin place fetch failed:', err);
        setGeoError('Could not load details for that starting point.');
      }
    },
    [placesLib, onSelectOrigin, resetSession],
  );

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Location services are not available in this browser.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        setSearchInput('Your current location');
        setShowDropdown(false);
        onSelectOrigin({
          label: 'Your current location',
          location: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
        });
      },
      () => {
        setGeoLoading(false);
        setGeoError('Location permission was declined. Type your starting landmark instead.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleReset = () => {
    setSearchInput('');
    setShowDropdown(false);
    setGeoError(null);
    resetSession();
    onClearOrigin();
  };

  const externalDirectionsUrl = clinicPlace
    ? `https://www.google.com/maps/dir/?api=1&destination=${clinicPlace.location.lat},${clinicPlace.location.lng}${
        origin ? `&origin=${origin.location.lat},${origin.location.lng}` : ''
      }&travelmode=${travelMode === 'WALKING' ? 'walking' : 'driving'}`
    : CLINIC_INFO.mapsUrl;

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <Navigation className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          <h3 className="font-title text-title-md text-on-surface">
            Directions to {CLINIC_INFO.clinicName}
          </h3>
        </div>

        {/* Travel Mode Segmented Control */}
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-surface-container-low border border-outline-variant self-start sm:self-auto max-w-full"
          role="radiogroup"
          aria-label="Travel mode"
        >
          {TRAVEL_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = travelMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeTravelMode(mode.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Origin Search Input + GPS Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
        <div ref={searchContainerRef} className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            aria-label="Starting point for directions"
            placeholder="Enter starting point (e.g. Chilakaluripet Bus Stand, Narasaraopet)"
            className="w-full rounded-full border border-outline bg-surface-container-lowest pl-9 pr-gutter-md py-2 font-body text-[16px] sm:text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />

          {showDropdown && (suggestions.length > 0 || autocompleteLoading) && (
            <ul
              role="listbox"
              className="absolute z-20 left-0 right-0 bottom-[calc(100%+6px)] bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-md max-h-56 overflow-y-auto"
            >
              {autocompleteLoading && suggestions.length === 0 && (
                <li className="px-gutter-md py-2.5 font-body text-body-sm text-on-surface-variant flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Searching places...</span>
                </li>
              )}
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onClick={() => void handleSuggestionClick(suggestion)}
                      className="w-full text-left px-gutter-md py-2.5 font-body text-body-sm text-on-surface hover:bg-surface-container-low flex items-start gap-2 cursor-pointer transition-colors"
                    >
                      <MapPin
                        className="w-4 h-4 text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            disabled={geoLoading}
            onClick={handleUseMyLocation}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2 rounded-full border border-outline-variant bg-surface-container-low text-primary hover:border-primary font-label text-label-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {geoLoading ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Use my location</span>
          </button>

          {origin && (
            <button
              type="button"
              onClick={handleReset}
              aria-label="Clear route"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Route Status / Summary Bar */}
      {(geoError || routeError) && (
        <div
          role="alert"
          className="bg-error-container border border-error rounded-lg px-gutter-md py-2 flex items-center gap-gutter-xs text-on-error-container font-body text-body-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{geoError || routeError}</span>
        </div>
      )}

      {routeLoading && (
        <div className="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
          <span>Calculating route to {CLINIC_INFO.clinicName}...</span>
        </div>
      )}

      {routeSummary && origin && !routeLoading && (
        <div className="bg-surface-container-low border border-outline-variant rounded-lg px-gutter-md py-2.5 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-on-surface-variant">Distance</span>
              <span className="font-mono text-title-md text-primary tabular-nums">
                {formatDistance(routeSummary.distanceMeters)}
              </span>
            </div>
            <span className="h-7 w-px bg-outline-variant" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-on-surface-variant">Est. travel</span>
              <span className="font-mono text-title-md text-on-surface tabular-nums">
                {formatDuration(routeSummary.durationMillis)}
              </span>
            </div>
            <span className="hidden sm:inline h-7 w-px bg-outline-variant" aria-hidden="true" />
            <div className="hidden sm:flex flex-col min-w-0 max-w-xs">
              <span className="font-label text-label-sm text-on-surface-variant">From</span>
              <span className="font-body text-body-sm text-on-surface truncate">{origin.label}</span>
            </div>
          </div>

          <a
            href={externalDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-md transition-colors whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Start navigation</span>
          </a>
        </div>
      )}
    </div>
  );
}

export function ClinicDirectionsMap({ compact = false }: ClinicDirectionsMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [clinicPlace, setClinicPlace] = useState<ResolvedClinicPlace | null>(null);
  const [clinicError, setClinicError] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(true);
  const [origin, setOrigin] = useState<ResolvedOrigin | null>(null);
  const [travelMode, setTravelMode] = useState<SupportedTravelMode>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  if (!apiKey) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs text-primary">
          <MapPin className="w-5 h-5 shrink-0" aria-hidden="true" />
          <h3 className="font-title text-title-md text-on-surface">
            Directions to {CLINIC_INFO.clinicName}
          </h3>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">{CLINIC_INFO.address}</p>
        <a
          href={CLINIC_INFO.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-gutter-xs self-start px-gutter-md py-2 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-md"
        >
          <Navigation className="w-4 h-4" aria-hidden="true" />
          <span>Open Google Maps</span>
        </a>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="IN">
      <div className="flex flex-col gap-gutter-md">
        <DirectionsControls
          origin={origin}
          onSelectOrigin={setOrigin}
          onClearOrigin={() => {
            setOrigin(null);
            setRouteSummary(null);
            setRouteError(null);
          }}
          travelMode={travelMode}
          onChangeTravelMode={setTravelMode}
          routeSummary={routeSummary}
          routeLoading={routeLoading}
          routeError={routeError}
          clinicPlace={clinicPlace}
        />

        {clinicError && (
          <div
            role="alert"
            className="bg-error-container border border-error rounded-lg px-gutter-md py-2 flex items-center gap-gutter-xs text-on-error-container font-body text-body-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{clinicError}</span>
          </div>
        )}

        {/* Explicit sized container (CF2) so the map never collapses to 0x0 */}
        <div
          className={`w-full rounded-lg overflow-hidden border border-outline-variant bg-surface-container-low ${
            compact ? 'h-[280px] sm:h-[340px] lg:h-[380px]' : 'h-[320px] sm:h-[420px] lg:h-[460px]'
          }`}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: 20.5937, lng: 78.9629 }}
            defaultZoom={5}
            gestureHandling="cooperative"
            mapTypeControl={false}
            streetViewControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          >
            <ClinicLocationResolver
              onResolved={(place) => {
                setClinicPlace(place);
                setClinicError(null);
              }}
              onError={setClinicError}
            />

            {clinicPlace && (
              <ClinicMarkerWithInfoWindow
                clinicPlace={clinicPlace}
                infoOpen={infoOpen}
                onToggleInfo={setInfoOpen}
              />
            )}

            {origin && (
              <AdvancedMarker position={origin.location} title={origin.label}>
                <Pin background="#A400B7" borderColor="#580063" glyphColor="#FFFFFF" scale={1} />
              </AdvancedMarker>
            )}

            <ClinicRouteLayer
              origin={origin?.location ?? null}
              destination={clinicPlace?.location ?? null}
              travelMode={travelMode}
              onRouteSummary={setRouteSummary}
              onLoadingChange={setRouteLoading}
              onError={setRouteError}
            />
          </GoogleMap>
        </div>
      </div>
    </APIProvider>
  );
}

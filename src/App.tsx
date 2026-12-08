import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import {
  INITIAL_SHOUTOUTS,
  type BookingRequest,
  type PageRoute,
  type ShoutOutCategory,
  type ShoutOutItem,
} from './data/clinic';
import { HomePage } from './pages/HomePage';
import { createServerBooking, type CreateServerBookingResponse } from './utils/bookingsApi';
import { installGlobalButtonPressEffect } from './utils/globalButtonPress';

const AwardsPage = lazy(() =>
  import('./pages/AwardsPage').then((m) => ({ default: m.AwardsPage })),
);
const BookingPage = lazy(() =>
  import('./pages/BookingPage').then((m) => ({ default: m.BookingPage })),
);
const ClinicDeskPage = lazy(() =>
  import('./pages/ClinicDeskPage').then((m) => ({ default: m.ClinicDeskPage })),
);
const ShoutOutPage = lazy(() =>
  import('./pages/ShoutOutPage').then((m) => ({ default: m.ShoutOutPage })),
);
const TreatmentsPage = lazy(() =>
  import('./pages/TreatmentsPage').then((m) => ({ default: m.TreatmentsPage })),
);
const VisionPage = lazy(() =>
  import('./pages/VisionPage').then((m) => ({ default: m.VisionPage })),
);

const SHOUTOUTS_STORAGE_KEY = 'krishna_dental_shoutouts_v2';
const APPRECIATED_STORAGE_KEY = 'krishna_dental_shoutout_likes_v2';
const BOOKINGS_STORAGE_KEY = 'krishna_dental_bookings_v1';

function readInitialRoute(): PageRoute {
  const pathname = window.location.pathname.replace(/\/+$/, '');
  if (pathname === '/desk') {
    return 'desk';
  }
  const hash = window.location.hash.replace('#', '');
  if (
    hash === 'treatments' ||
    hash === 'awards' ||
    hash === 'vision' ||
    hash === 'shoutout' ||
    hash === 'booking' ||
    hash === 'desk' ||
    hash === 'home'
  ) {
    return hash;
  }
  return 'home';
}

function readStoredShoutOuts(): ShoutOutItem[] {
  try {
    const raw = window.localStorage.getItem(SHOUTOUTS_STORAGE_KEY);
    if (!raw) return INITIAL_SHOUTOUTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_SHOUTOUTS;
    return parsed.map((item: ShoutOutItem) => ({
      ...item,
      message: typeof item.message === 'string' ? item.message.replace(/Sarvan/g, 'Saravan') : item.message,
    }));
  } catch {
    return INITIAL_SHOUTOUTS;
  }
}

function readStoredAppreciatedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(APPRECIATED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredBookings(): BookingRequest[] {
  try {
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageRoute>(readInitialRoute);
  const [preselectedReason, setPreselectedReason] = useState<string | undefined>(undefined);
  const [bookingFormFocusTick, setBookingFormFocusTick] = useState(0);
  const [savedBookings, setSavedBookings] = useState<BookingRequest[]>(readStoredBookings);
  const [shoutouts, setShoutouts] = useState<ShoutOutItem[]>(readStoredShoutOuts);
  const [appreciatedIds, setAppreciatedIds] = useState<string[]>(readStoredAppreciatedIds);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const internalNavigationRef = useRef(false);

  useEffect(() => {
    return installGlobalButtonPressEffect();
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const nextPage = readInitialRoute();
      setCurrentPage(nextPage);
      if (internalNavigationRef.current) {
        internalNavigationRef.current = false;
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const titles: Record<PageRoute, string> = {
      home: 'Krishna Dental Clinic — Chilakaluripet, Palnadu',
      treatments: 'Treatments & Services — Krishna Dental Clinic',
      awards: 'Awards & Certifications — Krishna Dental Clinic',
      vision: 'Vision & Clinical Philosophy — Krishna Dental Clinic',
      shoutout: 'Patient ShoutOuts — Krishna Dental Clinic',
      booking: 'Book an Appointment — Krishna Dental Clinic',
      desk: 'Clinic Desk Bookings — Krishna Dental Clinic',
    };
    document.title = titles[currentPage];

    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = currentPage === 'desk' ? 'noindex,nofollow' : 'index,follow';
  }, [currentPage]);

  const handleNavigate = (
    page: PageRoute,
    options?: { reason?: string; scrollToForm?: boolean },
  ) => {
    if (page === 'booking') {
      setPreselectedReason(options?.reason);
      if (options?.scrollToForm) {
        setBookingFormFocusTick((prev) => prev + 1);
      } else {
        setBookingFormFocusTick(0);
      }
    }

    setCurrentPage(page);
    if (page !== 'desk' && window.location.pathname.replace(/\/+$/, '') === '/desk') {
      window.history.replaceState(null, '', page === 'home' ? '/' : `/#${page}`);
    } else {
      const nextHash = page === 'home' ? '' : `#${page}`;
      if (window.location.hash !== nextHash) {
        internalNavigationRef.current = true;
        window.location.hash = nextHash;
      }
    }
    if (!(page === 'booking' && options?.scrollToForm)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmitBooking = async (
    input: Omit<BookingRequest, 'id' | 'createdAt'>,
  ): Promise<CreateServerBookingResponse> => {
    const result = await createServerBooking(input);
    if (!result.ok) {
      return result;
    }

    const next = [result.booking, ...savedBookings.filter((b) => b.id !== result.booking.id)];
    setSavedBookings(next);
    try {
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
    return result;
  };

  const handleCancelBooking = (id: string) => {
    const next = savedBookings.filter((b) => b.id !== id);
    setSavedBookings(next);
    try {
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleToggleAppreciate = (id: string) => {
    const alreadyLiked = appreciatedIds.includes(id);
    const nextLiked = alreadyLiked
      ? appreciatedIds.filter((item) => item !== id)
      : [...appreciatedIds, id];
    const nextShoutouts = shoutouts.map((item) =>
      item.id === id
        ? { ...item, appreciations: Math.max(0, item.appreciations + (alreadyLiked ? -1 : 1)) }
        : item,
    );
    setAppreciatedIds(nextLiked);
    setShoutouts(nextShoutouts);
    try {
      window.localStorage.setItem(APPRECIATED_STORAGE_KEY, JSON.stringify(nextLiked));
      window.localStorage.setItem(SHOUTOUTS_STORAGE_KEY, JSON.stringify(nextShoutouts));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleAddShoutOut = (input: {
    authorName: string;
    location: string;
    category: Exclude<ShoutOutCategory, 'all'>;
    treatment: string;
    rating: number;
    message: string;
  }) => {
    const monthYear = new Date().toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
    const created: ShoutOutItem = {
      ...input,
      id: `so-${Date.now()}`,
      dateLabel: monthYear,
      appreciations: 1,
    };
    const nextShoutouts = [created, ...shoutouts];
    const nextLiked = [...appreciatedIds, created.id];
    setShoutouts(nextShoutouts);
    setAppreciatedIds(nextLiked);
    try {
      window.localStorage.setItem(SHOUTOUTS_STORAGE_KEY, JSON.stringify(nextShoutouts));
      window.localStorage.setItem(APPRECIATED_STORAGE_KEY, JSON.stringify(nextLiked));
    } catch {
      // Ignore storage quota issues
    }
  };

  const appShell = (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-surface text-on-surface font-body overflow-x-clip">
      <a
        href="#main-content"
        className="skip-link"
      >
        Skip to main content
      </a>
      {mapsQuotaExceeded && (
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

      <Header
        currentPage={currentPage}
        onNavigate={handleNavigate}
        savedCount={savedBookings.length}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 page-transition" key={currentPage}>
        {currentPage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            savedBookings={savedBookings}
            onSubmitBooking={handleSubmitBooking}
          />
        )}
        {currentPage !== 'home' && (
          <Suspense
            fallback={
              <div
                role="status"
                aria-live="polite"
                className="max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl text-center font-body text-body-md text-on-surface-variant"
              >
                Loading page…
              </div>
            }
          >
            {currentPage === 'treatments' && <TreatmentsPage onNavigate={handleNavigate} />}
            {currentPage === 'awards' && <AwardsPage onNavigate={handleNavigate} />}
            {currentPage === 'vision' && <VisionPage onNavigate={handleNavigate} />}
            {currentPage === 'shoutout' && (
              <ShoutOutPage
                shoutouts={shoutouts}
                appreciatedIds={appreciatedIds}
                onToggleAppreciate={handleToggleAppreciate}
                onAddShoutOut={handleAddShoutOut}
                onNavigate={handleNavigate}
              />
            )}
            {currentPage === 'booking' && (
              <BookingPage
                initialReason={preselectedReason}
                scrollToFormTrigger={bookingFormFocusTick}
                savedBookings={savedBookings}
                onSubmitBooking={handleSubmitBooking}
                onCancelBooking={handleCancelBooking}
              />
            )}
            {currentPage === 'desk' && <ClinicDeskPage />}
          </Suspense>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );

  return appShell;
}

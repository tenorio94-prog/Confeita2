import { Suspense, lazy } from 'react';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PitangaDock } from './components/pitanga/PitangaDock';
import { PitangaProvider } from './components/pitanga/PitangaProvider';
import { LandingPage } from './pages/LandingPage';
import { PublicStorefrontPage } from './pages/PublicStorefrontPage';
import { ConfeitaStoreProvider } from './store/confeitaStore';
import { RouterProvider, useRouter } from './utils/router';

const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const BakerAppPage = lazy(() =>
  import('./pages/BakerAppPage').then((m) => ({ default: m.BakerAppPage }))
);
const OrderTrackingPage = lazy(() =>
  import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);

function RouteFallback() {
  return (
    <div
      className="min-h-screen bg-[#F6F1E9] px-4 sm:px-8 py-8"
      aria-busy="true"
      aria-label="Carregando página"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="h-7 w-40 rounded-lg confeita-shimmer" />
          <div className="h-9 w-24 rounded-[10px] confeita-shimmer" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-20 rounded-2xl confeita-shimmer" />
          <div className="h-20 rounded-2xl confeita-shimmer" />
          <div className="h-20 rounded-2xl confeita-shimmer hidden sm:block" />
          <div className="h-20 rounded-2xl confeita-shimmer hidden sm:block" />
        </div>
        <div className="space-y-3">
          <div className="h-24 rounded-2xl confeita-shimmer" />
          <div className="h-24 rounded-2xl confeita-shimmer" />
          <div className="h-24 rounded-2xl confeita-shimmer" />
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { pathname } = useRouter();

  if (pathname === '/' || pathname === '') {
    return <LandingPage />;
  }

  if (pathname === '/p' || pathname.startsWith('/p/')) {
    const slug = pathname.slice(3).split('/')[0] || undefined;
    return <PublicStorefrontPage slug={slug} />;
  }

  let routeNode = <LandingPage />;
  if (pathname === '/cadastro') {
    routeNode = <AccountPage initialMode="signup" />;
  } else if (pathname === '/entrar') {
    routeNode = <AccountPage initialMode="login" />;
  } else if (pathname === '/app' || pathname === '/painel') {
    routeNode = <BakerAppPage />;
  } else if (pathname === '/demo') {
    routeNode = <BakerAppPage isDemo />;
  } else if (pathname === '/privacidade') {
    routeNode = <PrivacyPage />;
  } else if (pathname === '/termos') {
    routeNode = <TermsPage />;
  } else if (pathname === '/meu-pedido' || pathname.startsWith('/meu-pedido/')) {
    const codeParam = pathname.startsWith('/meu-pedido/')
      ? decodeURIComponent(pathname.slice('/meu-pedido/'.length).split('/')[0] || '')
      : undefined;
    routeNode = <OrderTrackingPage codeParam={codeParam} />;
  } else {
    return <LandingPage />;
  }

  return <Suspense fallback={<RouteFallback />}>{routeNode}</Suspense>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ConfeitaStoreProvider>
          <RouterProvider>
            <PitangaProvider>
              <AppRoutes />
              <PitangaDock />
            </PitangaProvider>
            <Toaster
              position="bottom-center"
              offset={76}
              toastOptions={{
                style: {
                  background: '#1F1714',
                  color: '#FEFCF9',
                  border: '1px solid rgba(254, 252, 249, 0.12)',
                  borderRadius: '10px',
                  fontFamily: '"Plus Jakarta Sans", sans-serif',
                  fontSize: '13px',
                },
                actionButtonStyle: {
                  background: '#C92A4F',
                  color: '#FEFCF9',
                  borderRadius: '8px',
                  fontWeight: 600,
                },
              }}
            />
          </RouterProvider>
        </ConfeitaStoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

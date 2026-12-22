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
  return <div className="min-h-screen bg-[#FEFCF9]" aria-busy="true" />;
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

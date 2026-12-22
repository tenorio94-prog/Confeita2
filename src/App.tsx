import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PitangaDock } from './components/pitanga/PitangaDock';
import { PitangaProvider } from './components/pitanga/PitangaProvider';
import { AccountPage } from './pages/AccountPage';
import { BakerAppPage } from './pages/BakerAppPage';
import { LandingPage } from './pages/LandingPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { PublicStorefrontPage } from './pages/PublicStorefrontPage';
import { TermsPage } from './pages/TermsPage';
import { ConfeitaStoreProvider } from './store/confeitaStore';
import { RouterProvider, useRouter } from './utils/router';

function AppRoutes() {
  const { pathname } = useRouter();

  if (pathname === '/' || pathname === '') {
    return <LandingPage />;
  }

  if (pathname === '/cadastro') {
    return <AccountPage initialMode="signup" />;
  }

  if (pathname === '/entrar') {
    return <AccountPage initialMode="login" />;
  }

  if (pathname === '/app' || pathname === '/painel') {
    return <BakerAppPage />;
  }

  if (pathname === '/demo') {
    return <BakerAppPage isDemo />;
  }

  if (pathname === '/privacidade') {
    return <PrivacyPage />;
  }

  if (pathname === '/termos') {
    return <TermsPage />;
  }

  if (pathname === '/p' || pathname.startsWith('/p/')) {
    const slug = pathname.slice(3).split('/')[0] || undefined;
    return <PublicStorefrontPage slug={slug} />;
  }

  if (pathname === '/meu-pedido' || pathname.startsWith('/meu-pedido/')) {
    const codeParam = pathname.startsWith('/meu-pedido/')
      ? decodeURIComponent(pathname.slice('/meu-pedido/'.length).split('/')[0] || '')
      : undefined;
    return <OrderTrackingPage codeParam={codeParam} />;
  }

  return <LandingPage />;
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

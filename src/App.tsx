import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AccountPage } from './pages/AccountPage';
import { BakerAppPage } from './pages/BakerAppPage';
import { LandingPage } from './pages/LandingPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { PublicStorefrontPage } from './pages/PublicStorefrontPage';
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

  if (pathname === '/app') {
    return <BakerAppPage />;
  }

  if (pathname === '/demo') {
    return <BakerAppPage isDemo />;
  }

  if (pathname === '/privacidade') {
    return <PrivacyPage />;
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
            <AppRoutes />
          </RouterProvider>
        </ConfeitaStoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

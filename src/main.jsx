import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
<<<<<<< HEAD
import { MotionConfig } from 'framer-motion';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource-variable/dm-sans';
=======
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/hanken-grotesk';
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
import './styles.css';
import App from './App.jsx';
import { I18nProvider } from './i18n.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { CartProvider } from './lib/cart.jsx';
import { CatalogProvider } from './lib/catalog.jsx';
import { useRoute } from './lib/router.js';

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

function Root() {
  const route = useRoute();
  return route === 'admin' ? (
    <Suspense fallback={<div className="admin-loading">Loading…</div>}>
      <AdminApp />
    </Suspense>
  ) : <App />;
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <AuthProvider>
          <CatalogProvider>
            <CartProvider>
              <Root />
            </CartProvider>
          </CatalogProvider>
        </AuthProvider>
      </I18nProvider>
    </MotionConfig>
  </React.StrictMode>
);

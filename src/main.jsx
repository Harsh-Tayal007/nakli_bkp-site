// Auto-unregister stale service workers on localhost to prevent persistent caching issues
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister();
    }
  });
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { useAuthStore } from "@/store/useAuthStore"

// Fire auth check before first render.
// Race against 3s timeout so bad network never shows blank screen.
Promise.race([
  useAuthStore.getState().checkSession(),
  new Promise((resolve) => setTimeout(resolve, 3000)),
]).finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

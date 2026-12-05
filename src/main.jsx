import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import './index.css'
import App from './App.jsx'

// The build writes each page's schema into its own file (scripts/prerender-pages.mjs); the app
// writes the same blocks itself, so the built copies go before it starts.
document.querySelectorAll('script[data-prerendered]').forEach((el) => el.remove())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </StrictMode>,
)

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

try {
  const raw = localStorage.getItem('ecotrack_preferences_v1');
  if (raw) {
    const prefs = JSON.parse(raw) as {
      darkMode?: boolean;
      largeText?: boolean;
      reduceMotion?: boolean;
    };
    if (prefs.darkMode) document.documentElement.classList.add('dark');
    if (prefs.largeText) document.documentElement.classList.add('text-large');
    if (prefs.reduceMotion) document.documentElement.classList.add('reduce-motion');
  }
} catch {
  // ignore localStorage read errors on startup
}

createRoot(document.getElementById('root')!).render(<App />);

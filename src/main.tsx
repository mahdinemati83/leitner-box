import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles/tokens.css';
import './styles/global.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('ریشه برنامه در صفحه پیدا نشد.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);

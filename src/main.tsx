import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { initTheme } from './lib/theme';
import './styles.css';

// Antes de montar React: así no hay parpadeo claro al abrir en modo oscuro
initTheme();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

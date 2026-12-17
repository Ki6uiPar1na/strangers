import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Keep --app-height equal to the visible viewport so the chat input stays above the mobile keyboard.
(function trackViewport() {
  const vv = window.visualViewport;
  const set = () => {
    document.documentElement.style.setProperty('--app-height', (vv ? vv.height : window.innerHeight) + 'px');
    if (vv && vv.offsetTop) window.scrollTo(0, 0);
  };
  set();
  if (vv) {
    vv.addEventListener('resize', set);
    vv.addEventListener('scroll', set);
  }
  window.addEventListener('resize', set);
  window.addEventListener('orientationchange', set);
})();

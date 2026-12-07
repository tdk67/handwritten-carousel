import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/shantell-sans/400.css';
import '@fontsource/shantell-sans/600.css';
import '@fontsource/shantell-sans/800.css';
import '@fontsource/patrick-hand/400.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import './index.css';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

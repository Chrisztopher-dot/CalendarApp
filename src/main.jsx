import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { LanguageProvider } from './i18n/LanguageContext.jsx';
import { FeedbackProvider } from './components/common/FeedbackContext.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <LanguageProvider>
        <FeedbackProvider>
          <App />
        </FeedbackProvider>
      </LanguageProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);

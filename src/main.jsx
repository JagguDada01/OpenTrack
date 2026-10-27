import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { LibraryProvider } from './context/LibraryContext';
import { PlayerProvider } from './context/PlayerContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LibraryProvider>
      <PlayerProvider>
        <App />
      </PlayerProvider>
    </LibraryProvider>
  </React.StrictMode>
);

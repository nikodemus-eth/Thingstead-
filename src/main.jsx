import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/theme.css'
import './index.css'
import App from './App.jsx'
import { initDb } from './utils/sqliteDb.js'

const root = createRoot(document.getElementById('root'));

// Show a minimal loading indicator while SQLite initialises.
root.render(<p style={{ padding: '2rem', fontFamily: 'system-ui' }}>Loading…</p>);

initDb()
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch((err) => {
    console.error('Failed to initialise database:', err);
    root.render(
      <p style={{ padding: '2rem', color: 'crimson', fontFamily: 'system-ui' }}>
        Failed to load application database. Please refresh or check browser compatibility.
      </p>,
    );
  });

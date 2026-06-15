import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Login, { isAuthenticated } from './Login';

function Root() {
  const [authed, setAuthed] = useState(isAuthenticated());
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;
  return <App />;
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<React.StrictMode><Root /></React.StrictMode>);

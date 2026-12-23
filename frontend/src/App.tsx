// Route table for the whole app.
import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { LibraryPage } from './pages/LibraryPage';
import { UploadPage } from './pages/UploadPage';
import { SearchPage } from './pages/SearchPage';
import { BookPage } from './pages/BookPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReaderPage } from './pages/ReaderPage';

// Pages that require login share the same navbar + layout.
const protectedPage = (element: ReactNode) => (
  <ProtectedRoute>
    <Layout>{element}</Layout>
  </ProtectedRoute>
);

export function App() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-ink/50">Loading…</div>;
  }

  return (
    <div key={location.pathname} className="route-transition">
      <Routes>
        {/* Public */}
        <Route path="/" element={user ? <Navigate to="/library" replace /> : <LandingPage />} />
        <Route path="/login" element={user ? <Navigate to="/library" replace /> : <LoginPage />} />
        <Route path="/signup" element={user ? <Navigate to="/library" replace /> : <SignupPage />} />

        {/* Protected */}
        <Route path="/library" element={protectedPage(<LibraryPage />)} />
        <Route path="/upload" element={protectedPage(<UploadPage />)} />
        <Route path="/search" element={protectedPage(<SearchPage />)} />
        <Route path="/settings" element={protectedPage(<SettingsPage />)} />
        <Route
          path="/books/:id/read"
          element={
            <ProtectedRoute>
              <ReaderPage />
            </ProtectedRoute>
          }
        />
        <Route path="/books/:id" element={protectedPage(<BookPage />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
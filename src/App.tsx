import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { CONFIG, getBreakingNewsItems } from './config/constants';
import { BreakingTicker } from './components/layout/BreakingTicker';
import { Header } from './components/layout/Header';
import { MobileMenu } from './components/layout/MobileMenu';
import { Footer } from './components/layout/Footer';
import { SearchModal } from './components/common/SearchModal';
import { FeedPage } from './pages/FeedPage';
import { useUIStore } from './store/useUIStore';
import { useAuthStore } from './store/useAuthStore';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { useNavigate } from 'react-router-dom';

const EventPage = lazy(() => import('./pages/EventPage').then((module) => ({ default: module.EventPage })));
const GraphPage = lazy(() => import('./pages/GraphPage').then((module) => ({ default: module.GraphPage })));
const PersonMapPage = lazy(() => import('./pages/PersonMapPage').then((module) => ({ default: module.PersonMapPage })));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage').then((module) => ({ default: module.BookmarksPage })));
const TimelinePage = lazy(() => import('./pages/TimelinePage').then((module) => ({ default: module.TimelinePage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })));

function AppContent() {
  const navigate = useNavigate();
  const {
    isDarkMode,
    toggleDarkMode,
    searchModalOpen,
    setSearchModalOpen,
    menuOpen,
    setMenuOpen,
    activeCategory,
    setActiveCategory,
    setSearchQuery,
    locale,
    setLocale,
  } = useUIStore();
  const hydrateAuth = useAuthStore((state) => state.hydrate);
  const authStatus = useAuthStore((state) => state.status);
  const authUser = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    void hydrateAuth();
  }, [hydrateAuth]);

  return (
    <div className={`min-h-screen bg-white dark:bg-[#09090b] text-slate-900 dark:text-slate-100 selection:bg-blue-100 dark:selection:bg-blue-900/30 overflow-x-hidden transition-colors duration-300 ${CONFIG.theme.fontSans}`}>
      {/* Modals */}
      <SearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onSearch={(q) => {
          setSearchQuery(q);
          setSearchModalOpen(false);
          navigate('/');
        }}
      />
      <MobileMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        onCategorySelect={(cat) => {
          setActiveCategory(cat);
          setMenuOpen(false);
          navigate('/');
        }}
        activeCategory={activeCategory}
        locale={locale}
      />

      {/* Global Ticker */}
      <BreakingTicker items={getBreakingNewsItems(locale)} />

      {/* Navigation Header */}
      <Header
        onMenuClick={() => setMenuOpen(true)}
        onSearchClick={() => setSearchModalOpen(true)}
        onCategorySelect={(cat) => {
          setActiveCategory(cat);
          navigate('/');
        }}
        onLogoClick={() => {
          setActiveCategory(null);
          setSearchQuery('');
          navigate('/');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onThemeToggle={toggleDarkMode}
        onLocaleChange={setLocale}
        isDarkMode={isDarkMode}
        activeCategory={activeCategory}
        locale={locale}
        onViewGraph={() => navigate('/graph')}
        onViewBookmarks={() => navigate('/bookmarks')}
        onAuthClick={() => navigate('/auth')}
        onLogout={() => void logout()}
        authStatus={authStatus}
        userEmail={authUser?.email ?? null}
      />

      {/* Main Content */}
      <main>
        <Suspense fallback={<div className="min-h-[40vh]" />}>
          <Routes>
            <Route path="/" element={<FeedPage />} />
            <Route path="/event/:eventId" element={<EventPage />} />
            <Route path="/timeline/:articleId" element={<TimelinePage />} />
            <Route path="/article/:articleId" element={<TimelinePage />} />
            <Route path="/graph" element={<GraphPage />} />
            <Route path="/people-map" element={<PersonMapPage />} />
            <Route
              path="/bookmarks"
              element={(
                <ProtectedRoute>
                  <BookmarksPage />
                </ProtectedRoute>
              )}
            />
            <Route path="/auth" element={<AuthPage />} />
          </Routes>
        </Suspense>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

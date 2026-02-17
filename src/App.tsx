import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { CONFIG, getBreakingNewsItems } from './config/constants';
import { BreakingTicker } from './components/layout/BreakingTicker';
import { Header } from './components/layout/Header';
import { MobileMenu } from './components/layout/MobileMenu';
import { Footer } from './components/layout/Footer';
import { SearchModal } from './components/common/SearchModal';
import { FeedPage } from './pages/FeedPage';
import { EventPage } from './pages/EventPage';
import { GraphPage } from './pages/GraphPage';
import { PersonMapPage } from './pages/PersonMapPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { TimelinePage } from './pages/TimelinePage';
import { useUIStore } from './store/useUIStore';
import { useAuthStore } from './store/useAuthStore';
import { useNavigate } from 'react-router-dom';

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
      />

      {/* Main Content */}
      <main>
        <Routes>
          <Route path="/" element={<FeedPage />} />
          <Route path="/event/:eventId" element={<EventPage />} />
          <Route path="/timeline/:articleId" element={<TimelinePage />} />
          <Route path="/article/:articleId" element={<TimelinePage />} />
          <Route path="/graph" element={<GraphPage />} />
          <Route path="/people-map" element={<PersonMapPage />} />
          <Route path="/bookmarks" element={<BookmarksPage />} />
        </Routes>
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

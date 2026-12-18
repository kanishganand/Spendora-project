import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { OwnerConsoleModal } from './components/OwnerConsoleModal.tsx';
import { api } from './services/api.ts';
import type { Category, PublicFeedbackEntry, Transaction, UserProfile } from './types/finance.ts';

export default function App() {
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [publishedFeedback, setPublishedFeedback] = useState<PublicFeedbackEntry[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [ownerConsoleOpen, setOwnerConsoleOpen] = useState(false);

  const loadPublishedFeedback = useCallback(async () => {
    try {
      const list = await api.getPublishedFeedback();
      setPublishedFeedback(list);
    } catch {
      // Keep UI clean if backend is momentarily unavailable
    }
  }, []);

  const loadUserData = useCallback(async () => {
    const [cats, txns] = await Promise.all([api.getCategories(), api.getTransactions()]);
    setCategories(cats);
    setTransactions(txns);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [sessionUser] = await Promise.all([api.me(), loadPublishedFeedback()]);
        if (!active) return;
        if (sessionUser) {
          setUser(sessionUser);
          await loadUserData();
        }
      } catch {
        // Unauthenticated session stays on landing page
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPublishedFeedback, loadUserData]);

  const handleOpenAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = async (authenticatedUser: UserProfile) => {
    setUser(authenticatedUser);
    setAuthModalOpen(false);
    await loadUserData();
    setView('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleTryDemo = async () => {
    const demoUser = await api.loginDemo();
    await handleAuthSuccess(demoUser);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setCategories([]);
    setTransactions([]);
    setView('landing');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-white">
        <div className="text-center">
          <p className="font-display text-xl font-bold tracking-tight text-white">SPENDORA</p>
          <p className="mt-2 text-xs text-zinc-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {view === 'dashboard' && user ? (
        <Dashboard
          user={user}
          categories={categories}
          transactions={transactions}
          onRefreshData={loadUserData}
          onUserUpdated={setUser}
          onLogout={handleLogout}
          onBackHome={() => {
            setView('landing');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenOwnerConsole={() => setOwnerConsoleOpen(true)}
        />
      ) : (
        <LandingPage
          user={user}
          publishedFeedback={publishedFeedback}
          onOpenAuth={handleOpenAuth}
          onEnterDashboard={() => {
            setView('dashboard');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onTryDemo={handleTryDemo}
          onOpenOwnerConsole={() => setOwnerConsoleOpen(true)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <OwnerConsoleModal
        isOpen={ownerConsoleOpen}
        onClose={() => setOwnerConsoleOpen(false)}
        onPublishedChanged={loadPublishedFeedback}
      />
    </>
  );
}

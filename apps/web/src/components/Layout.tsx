import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router';
import type { User } from '@gymhage/contracts';
import { syncAll } from '../lib/drafts.ts';
import { useI18n, type Key } from '../lib/i18n.tsx';
import { useSession } from '../lib/queries.ts';
import { buttonClass, LoadError, Loading } from './ui.tsx';

export function LanguageSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <button type="button" lang={lang === 'so' ? 'en' : 'so'} className={buttonClass.secondary} onClick={() => setLang(lang === 'so' ? 'en' : 'so')}>
      {lang === 'so' ? 'English' : 'Soomaali'}
    </button>
  );
}

const Brand = () => (
  <Link to="/" className="flex items-center gap-2 text-lg font-extrabold">
    <img src="/icon.svg" alt="" className="size-8" /> GymHage
  </Link>
);

export function PublicLayout() {
  const { t } = useI18n();
  const { data } = useSession();
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Brand />
        <nav className="flex flex-wrap items-center gap-2">
          <Link className="px-2 py-2 underline-offset-4 hover:underline" to="/exercises">{t('exercises')}</Link>
          <LanguageSwitch />
          <Link className={buttonClass.secondary} to={data?.user ? '/app' : '/login'}>{t(data?.user ? 'home' : 'signIn')}</Link>
        </nav>
      </header>
      <main><Outlet /></main>
    </div>
  );
}

const NAV: { to: string; key: Key; icon: string }[] = [
  { to: '/app', key: 'home', icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
  { to: '/app/workouts', key: 'workout', icon: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10' },
  { to: '/app/meals', key: 'meals', icon: 'M6 3v7a3 3 0 006 0V3M9 13v8M18 3c-2 2-3 5-3 8h3zm0 8v10' },
  { to: '/app/progress', key: 'progress', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { to: '/app/profile', key: 'profile', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0' },
];

export const useUser = () => useOutletContext<User>();

/** The guard is for navigation only; the API enforces authorization on every request. */
export function AppLayout() {
  const { t, setLang } = useI18n();
  const session = useSession();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = session.data?.user;

  // Apply the account's language once per account.
  useEffect(() => {
    if (user) setLang(user.language);
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const run = () => void syncAll(user.id).then(() => queryClient.invalidateQueries({ queryKey: ['private', user.id] }));
    run();
    window.addEventListener('online', run);
    return () => window.removeEventListener('online', run);
  }, [user?.id, queryClient]);

  if (session.isPending) return <Loading />;
  if (session.isError && !session.data) return <div className="p-4"><LoadError error={session.error} retry={() => void session.refetch()} /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="md:flex">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-raised focus:p-3">{t('skipNav')}</a>
      <nav aria-label="GymHage" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-r md:border-t-0 md:p-3">
        <div className="mb-6 hidden md:block"><Brand /></div>
        <ul className="grid grid-cols-5 md:flex md:flex-col md:gap-1">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.to === '/app'} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${isActive ? 'font-bold text-accent md:bg-raised' : 'text-muted'}`}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.icon} /></svg>
                {t(n.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main id="content" className="mx-auto w-full min-w-0 max-w-2xl space-y-4 p-4 pb-24 md:pb-8">
        <Outlet context={user} />
      </main>
    </div>
  );
}

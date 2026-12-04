import { Link } from 'react-router';
import { buttonClass, Card } from '../components/ui.tsx';
import { useI18n } from '../lib/i18n.tsx';

export function Landing() {
  const { t } = useI18n();
  return (
    <div className="space-y-10">
      <div className="space-y-5 py-8">
        <h1 className="max-w-2xl text-4xl! sm:text-5xl!">{t('heroTitle')}</h1>
        <p className="max-w-xl text-lg text-muted">{t('heroText')}</p>
        <div className="flex flex-wrap gap-3">
          <Link className={buttonClass.primary} to="/register">{t('getStarted')}</Link>
          <Link className={buttonClass.secondary} to="/exercises">{t('exercises')}</Link>
        </div>
      </div>
      <Card>
        <h2 className="mb-3">{t('how')}</h2>
        <ol className="list-decimal space-y-2 pl-5">
          {(['how1', 'how2', 'how3', 'how4'] as const).map((k) => <li key={k}>{t(k)}</li>)}
        </ol>
      </Card>
      <p className="text-sm text-muted">{t('early')} {t('notReviewed')}</p>
    </div>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return <div className="space-y-4 py-8"><h1>{t('notFound')}</h1><Link className={buttonClass.secondary} to="/">{t('home')}</Link></div>;
}

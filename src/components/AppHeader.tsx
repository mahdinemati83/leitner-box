import type { PageRoute } from '../types/models.js';

interface AppHeaderProps {
  readonly route: PageRoute;
  readonly hasActiveSession: boolean;
  readonly onNavigate: (route: PageRoute) => void;
}

export function AppHeader({
  route,
  hasActiveSession,
  onNavigate,
}: AppHeaderProps): React.JSX.Element {
  const isDecksActive = route.page === 'decks' || route.page === 'deck-cards' || route.page === 'exam';

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => onNavigate({ page: 'decks' })}
        >
          <span className="brand-mark" aria-hidden="true">
            L5
          </span>
          <span>جعبه لایتنر</span>
        </button>

        <nav className="nav-list" aria-label="منوی اصلی">
          <button
            type="button"
            className={`nav-btn ${isDecksActive ? 'is-active' : ''}`}
            onClick={() => onNavigate({ page: 'decks' })}
          >
            مجموعه‌ها
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'study' ? 'is-active' : ''}`}
            onClick={() => onNavigate({ page: 'study' })}
          >
            <span>جلسه مطالعه</span>
            {hasActiveSession ? <span className="nav-dot" title="جلسه نیمه‌تمام فعال" /> : null}
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'all-cards' ? 'is-active' : ''}`}
            onClick={() => onNavigate({ page: 'all-cards' })}
          >
            همه کارت‌ها
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'settings' ? 'is-active' : ''}`}
            onClick={() => onNavigate({ page: 'settings' })}
          >
            تنظیمات
          </button>
        </nav>
      </div>
    </header>
  );
}

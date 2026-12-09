import { Link, useParams } from 'react-router-dom';
import coreStyles from '../core/core.module.css';
import publicStyles from './public.module.css';
import { ButtonLink, EmptyState, OfflineBanner, PageBackdrop, SkipLink, ThemeToggle } from '../../components/ui';
import { usePageTitle } from '../../hooks/usePageTitle';
import { STRINGS } from '../../strings/en';
import { TRACE_STRINGS } from '../../strings/trace';

const T = TRACE_STRINGS;
const L = TRACE_STRINGS.legacy;

/** Old /trace/:code links. Shoppers land here, so the page talks to them, not to staff. */
export function LegacyTracePage() {
  const { code = '' } = useParams<{ code: string }>();
  usePageTitle(L.pageTitle);

  return (
    <div className={publicStyles.publicRoot}>
      <SkipLink targetId="main-content" />
      <OfflineBanner />
      <header className={publicStyles.publicHeader}>
        <Link to="/" className={publicStyles.brandLink}>
          {STRINGS.app.name}
        </Link>
        <ThemeToggle compact />
      </header>

      <main id="main-content" tabIndex={-1} className={publicStyles.publicMain}>
        <PageBackdrop backdropKey="trace-public" variant="full">
          <div className={publicStyles.traceCard}>
            <div data-testid="legacy-trace-deprecation">
              <EmptyState
                title={L.title}
                description={L.body}
                action={
                  <ButtonLink to="/" variant="primary">
                    {L.home}
                  </ButtonLink>
                }
              />
            </div>
            {code ? <div className={coreStyles.metaLabel}>{L.requested(code)}</div> : null}
          </div>
        </PageBackdrop>
      </main>

      <footer className={publicStyles.publicFooter}>
        <span>{T.copyright(new Date().getFullYear())}</span>
        <nav className={publicStyles.footerLinks} aria-label={T.footerLabel}>
          <Link to="/privacy">{STRINGS.publicPages.privacyTitle}</Link>
          <Link to="/terms">{STRINGS.publicPages.termsTitle}</Link>
        </nav>
      </footer>
    </div>
  );
}

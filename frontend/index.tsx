import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke, view } from '@forge/bridge';
import '@atlaskit/css-reset';
import DashboardIcon from '@atlaskit/icon/core/dashboard';
import TimelineIcon from '@atlaskit/icon/core/timeline';
import SettingsIcon from '@atlaskit/icon/core/settings';
import AiChatIcon from '@atlaskit/icon/core/ai-chat';
import PortfolioPage from './portfolio/Portfolio';
import GoalDetailPage from './goal/GoalDetail';
import SetupPage from './setup/Setup';
import SettingsPage from './settings/Settings';
import { GLOBAL_CSS, Button, Spinner, BrandMark, askRovo } from './ui/kit';
import { t } from './ui/tokens';

export type Page =
  | { name: 'portfolio' }
  | { name: 'goal'; goalAri: string; goalName: string }
  | { name: 'setup' }
  | { name: 'settings' };

// Follow the user's Jira theme (light / dark) through Atlassian design tokens.
view.theme.enable().catch(() => undefined);

const style = document.createElement('style');
style.textContent = GLOBAL_CSS;
document.head.appendChild(style);

/** Preview builds only (screenshots): open a page from `?page=`. */
function initialPage(): Page {
  if ((import.meta as any).env?.MODE !== 'preview') return { name: 'portfolio' };
  const p = new URLSearchParams(location.search).get('page');
  if (p === 'goal') return { name: 'goal', goalAri: 'ari:cloud:townsquare:site:goal/27', goalName: 'Increase sales conversion rate' };
  if (p === 'setup' || p === 'settings') return { name: p };
  return { name: 'portfolio' };
}

function App() {
  const [page, setPage] = useState<Page>(initialPage);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [rovoMissing, setRovoMissing] = useState(false);

  useEffect(() => {
    invoke('bootstrap').then(() => setBootstrapped(true)).catch(() => setBootstrapped(true));
  }, []);

  const navigate = (next: Page) => {
    setPage(next);
    window.scrollTo(0, 0);
  };

  const ask = async () => {
    const prompt = page.name === 'goal'
      ? `Explain the status of goal "${page.goalName}" against its Jira work, and what to ask its owner.`
      : 'Which goals are watermelons this week, and which status claims have nothing backing them?';
    setRovoMissing(!(await askRovo(prompt)));
  };

  return (
    <div style={{ minHeight: '100vh', background: t.surface, color: t.text }}>
      <TopBar page={page} navigate={navigate} onAskRovo={ask} />
      {rovoMissing && (
        <div style={{ maxWidth: 1200, margin: '12px auto 0', padding: '0 24px', color: t.textSubtle, fontSize: 13 }}>
          Rovo isn't available on this site. The Watermelon agent needs Rovo to be turned on.
        </div>
      )}
      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 48px' }}>
        {!bootstrapped ? (
          <div style={{ padding: 64, textAlign: 'center' }}><Spinner size="medium" label="Starting Watermelon…" /></div>
        ) : page.name === 'portfolio' ? (
          <PortfolioPage navigate={navigate} />
        ) : page.name === 'goal' ? (
          <GoalDetailPage key={page.goalAri} goalAri={page.goalAri} goalName={page.goalName} navigate={navigate} />
        ) : page.name === 'setup' ? (
          <SetupPage navigate={navigate} />
        ) : (
          <SettingsPage navigate={navigate} />
        )}
      </main>
    </div>
  );
}

function TopBar({ page, navigate, onAskRovo }: { page: Page; navigate: (p: Page) => void; onAskRovo: () => void }) {
  const items = [
    { id: 'portfolio', label: 'Goal audit', icon: DashboardIcon, target: { name: 'portfolio' } as Page },
    { id: 'setup', label: 'Demo', icon: TimelineIcon, target: { name: 'setup' } as Page },
    { id: 'settings', label: 'Scoring rules', icon: SettingsIcon, target: { name: 'settings' } as Page },
  ];
  const activeId = page.name === 'goal' ? 'portfolio' : page.name;

  return (
    <header style={{ borderBottom: `1px solid ${t.border}`, background: t.surface, position: 'sticky', top: 0, zIndex: 10 }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', gap: 20 }}>
        <button
          onClick={() => navigate({ name: 'portfolio' })}
          style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          <BrandMark size={32} />
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 }}>
            <span style={{ fontWeight: 700, fontSize: 16, color: t.text }}>Watermelon</span>
            <span style={{ fontSize: 11, color: t.textSubtlest }}>Goal status audit</span>
          </span>
        </button>
        <span style={{ width: 1, height: 24, background: t.border }} />
        <nav style={{ display: 'flex', gap: 2, height: '100%', alignItems: 'stretch' }}>
          {items.map((it) => {
            const active = it.id === activeId;
            const Icon = it.icon;
            return (
              <button
                key={it.id}
                className="wm-nav-btn"
                onClick={() => navigate(it.target)}
                aria-current={active ? 'page' : undefined}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: 'none', border: 'none', cursor: 'pointer', padding: '0 10px', font: 'inherit', fontWeight: 500,
                  color: active ? t.textSelected : t.textSubtle,
                  boxShadow: active ? `inset 0 -3px 0 ${t.textSelected}` : 'none',
                }}
              >
                <Icon label="" color="currentColor" />
                {it.label}
              </button>
            );
          })}
        </nav>
        <div style={{ flex: 1 }} />
        <Button appearance="rovo" iconBefore={AiChatIcon} onClick={onAskRovo} title="Ask the Watermelon agent in Rovo Chat">
          Ask Rovo
        </Button>
      </div>
    </header>
  );
}

createRoot(document.getElementById('root')!).render(<App />);

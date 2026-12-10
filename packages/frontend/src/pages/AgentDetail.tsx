import { A, useLocation, useParams } from '@solidjs/router';
import { For, type ParentComponent, Show } from 'solid-js';
import { CATEGORY_LABELS, type AgentCategory } from 'manifest-shared';
import { Title } from '@solidjs/meta';
import { agentPath } from '../services/routing.js';
import { agentDisplayName } from '../services/agent-display-name.js';
import { agentCategory, agentPlatformIcon } from '../services/agent-platform-store.js';
import { uiStyle } from '../services/ui-style.js';
import HarnessSummaryStrip from '../components/HarnessSummaryStrip.js';

const SETTINGS_SUBS = [
  { sub: '/settings', label: 'General' },
  { sub: '/providers', label: 'Providers' },
  { sub: '/guardrails', label: 'Limits' },
];

/**
 * AgentDetail — horizontal-tabbed shell for the agent detail view.
 *
 * Renders a header (back-link to /harnesses + platform icon + agent display name)
 * and a horizontal tab bar (Overview / Routing / Providers / Limits / Settings).
 * Child routes render in the body via props.children (SolidJS nested <Route>).
 */
const AgentDetail: ParentComponent = (props) => {
  const params = useParams<{ agentName: string }>();
  const location = useLocation();

  const agentName = () => decodeURIComponent(params.agentName);
  const path = (sub: string) => agentPath(params.agentName, sub);

  const isActive = (sub: string) => {
    const p = path(sub);
    if (sub === '' || sub === '/overview') {
      return location.pathname === path('') || location.pathname === path('/overview');
    }
    if (sub === '/routing') {
      return location.pathname === path('/routing');
    }
    return location.pathname.startsWith(p);
  };
  const focus = () => uiStyle() === 'focus';
  const inSettings = () => SETTINGS_SUBS.some((s) => isActive(s.sub));
  const categoryLabel = () => CATEGORY_LABELS[agentCategory() as AgentCategory];

  return (
    <div class="container--lg">
      <Title>{agentDisplayName() ?? agentName()} | TierGates</Title>

      <div style="margin-bottom: 8px;">
        <A
          href="/harnesses"
          style="color: hsl(var(--muted-foreground)); font-size: var(--font-size-sm); text-decoration: none;"
        >
          ← Harnesses
        </A>
      </div>

      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 0;">
        <Show when={agentPlatformIcon()}>
          <img
            src={agentPlatformIcon()!}
            alt=""
            width="28"
            height="28"
            class="platform-icon"
            style="flex-shrink: 0;"
          />
        </Show>
        <h1 class="page-header__title" style="margin: 0;">
          {agentDisplayName() ?? agentName()}
        </h1>
        <Show when={focus() && categoryLabel()}>
          <span class="harness-list__category">{categoryLabel()}</span>
        </Show>
      </div>

      <Show
        when={focus()}
        fallback={
          <>
            {/* Horizontal tabs */}
            <div
              class="panel__tabs panel__tabs--fade"
              role="tablist"
              style="margin-top: 12px; margin-bottom: 0;"
            >
              <A
                href={path('')}
                role="tab"
                aria-selected={isActive('/overview')}
                class="panel__tab"
                classList={{ 'panel__tab--active': isActive('/overview') }}
              >
                Overview
              </A>
              <A
                href={path('/routing')}
                role="tab"
                aria-selected={isActive('/routing')}
                class="panel__tab"
                classList={{ 'panel__tab--active': isActive('/routing') }}
              >
                Routing
              </A>
              <A
                href={path('/providers')}
                role="tab"
                aria-selected={isActive('/providers')}
                class="panel__tab"
                classList={{ 'panel__tab--active': isActive('/providers') }}
              >
                Providers
              </A>
              <A
                href={path('/guardrails')}
                role="tab"
                aria-selected={isActive('/guardrails')}
                class="panel__tab"
                classList={{ 'panel__tab--active': isActive('/guardrails') }}
              >
                Limits
              </A>
              <A
                href={path('/settings')}
                role="tab"
                aria-selected={isActive('/settings')}
                class="panel__tab"
                classList={{ 'panel__tab--active': isActive('/settings') }}
              >
                Settings
              </A>
            </div>
            <hr style="border: none; border-top: 1px solid hsl(var(--border)); margin: 8px 0 24px;" />
          </>
        }
      >
        <HarnessSummaryStrip agentName={agentName()} />
        <div
          class="panel__tabs panel__tabs--fade"
          role="tablist"
          style="margin-top: 16px; margin-bottom: 0;"
        >
          <A
            href={path('')}
            role="tab"
            aria-selected={isActive('/overview')}
            class="panel__tab"
            classList={{ 'panel__tab--active': isActive('/overview') }}
          >
            Activity
          </A>
          <A
            href={path('/routing')}
            role="tab"
            aria-selected={isActive('/routing')}
            class="panel__tab"
            classList={{ 'panel__tab--active': isActive('/routing') }}
          >
            Routing
          </A>
          <A
            href={path('/settings')}
            role="tab"
            aria-selected={inSettings()}
            class="panel__tab"
            classList={{ 'panel__tab--active': inSettings() }}
          >
            Settings
          </A>
        </div>
        <hr style="border: none; border-top: 1px solid hsl(var(--border)); margin: 8px 0 16px;" />
        <Show when={inSettings()}>
          <nav class="harness-subnav" aria-label="Settings sections">
            <For each={SETTINGS_SUBS}>
              {(s) => (
                <A
                  href={path(s.sub)}
                  class="chart-card__filter-btn"
                  classList={{ 'chart-card__filter-btn--active': isActive(s.sub) }}
                  aria-current={isActive(s.sub) ? 'page' : undefined}
                >
                  {s.label}
                </A>
              )}
            </For>
          </nav>
        </Show>
      </Show>

      {/* Tab content from child routes */}
      {props.children}
    </div>
  );
};

export default AgentDetail;

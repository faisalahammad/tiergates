import { Navigate } from '@solidjs/router';
import { Show, type Component } from 'solid-js';
import ProviderConnectionsPage from './ProviderConnectionsPage.jsx';
import { uiStyle } from '../../services/ui-style.js';

/**
 * `/providers` is the Focus layout's one providers page, opening on every
 * connection type. Classic keeps three pages, so it redirects to Usage-based.
 */
const AllProviders: Component = () => (
  <Show when={uiStyle() === 'focus'} fallback={<Navigate href="/providers/usage-based" />}>
    <ProviderConnectionsPage kind="byok" initialFilter="all" />
  </Show>
);

export default AllProviders;

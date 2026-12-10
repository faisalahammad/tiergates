export interface MessageRow {
  id: string;
  timestamp: string;
  agent_name: string | null;
  model: string | null;
  provider?: string | null;
  custom_provider_name?: string | null;
  display_name?: string | null;
  routing_tier?: string;
  routing_reason?: string;
  specificity_category?: string;
  header_tier_id?: string;
  header_tier_name?: string;
  header_tier_color?: string;
  input_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
  cost: number | null;
  status: string;
  error_message?: string | null;
  error_http_status?: number | null;
  /** Documented Manifest error code ('M100', 'M300', …). Null for provider failures. */
  error_code?: string | null;
  /** WHO caused a failure: provider | transport | config | policy | internal | request. */
  error_origin?: string | null;
  /** WHAT kind of failure it was (rate_limit, auth, billing, no_provider_key, timeout, …). */
  error_class?: string | null;
  auth_type?: string | null;
  fallback_from_model?: string | null;
  fallback_index?: number | null;
  cache_read_tokens?: number | null;
  cache_creation_tokens?: number | null;
  duration_ms?: number | null;
  feedback_rating?: string | null;
  autofix_applied?: boolean;
  /** Some hop of this request was retried on the same provider's next key. */
  key_failover?: boolean;
  autofix_role?: string | null;
  attempt_count?: number;
}

export function routingTierLabel(tier: string | null | undefined): string | undefined {
  if (!tier) return undefined;
  return tier === 'direct' ? 'DIRECT' : tier;
}

export type MessageColumnKey =
  'status' | 'date' | 'agent' | 'model' | 'totalTokens' | 'cache' | 'cost' | 'duration';

// Reading order: outcome, when, who, what, then usage. Cross-harness lists
// insert the harness column after 'model'.
export const REQUEST_COLUMNS: MessageColumnKey[] = [
  'status',
  'date',
  'model',
  'totalTokens',
  'cache',
  'cost',
  'duration',
];

/** `columns` with the harness column, for lists that span every harness. */
export function withAgentColumn(columns: MessageColumnKey[]): MessageColumnKey[] {
  const at = columns.indexOf('model') + 1;
  return [...columns.slice(0, at), 'agent', ...columns.slice(at)];
}

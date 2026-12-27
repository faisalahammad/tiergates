import { Entity, Column, PrimaryColumn } from 'typeorm';
import type { TimeFormat } from 'manifest-shared';
import { timestampType, timestampDefault } from '../common/utils/postgres-sql';

/**
 * Singleton row holding the anonymous install identity used by the telemetry
 * sender. Only one row exists per installation — the PK is the literal string
 * `'singleton'` so `INSERT ... ON CONFLICT DO NOTHING` is idempotent across
 * parallel boots.
 */
@Entity('install_metadata')
export class InstallMetadata {
  @PrimaryColumn('varchar')
  id!: string;

  @Column('varchar')
  install_id!: string;

  @Column(timestampType(), { default: timestampDefault() })
  created_at!: string;

  @Column(timestampType(), { nullable: true })
  first_send_at!: string | null;

  @Column(timestampType(), { nullable: true })
  last_sent_at!: string | null;

  /** When the self-hosted install consented to Autofix (null = never). */
  @Column(timestampType(), { nullable: true })
  autofix_consented_at!: string | null;

  /** Self-hosted super admin: the first user who signed up (null = not resolved yet). */
  @Column('varchar', { nullable: true })
  super_admin_user_id!: string | null;

  /** False when the super admin closed sign-up for new users. */
  @Column('boolean', { default: true })
  signup_enabled!: boolean;

  /** Days to keep recorded request and response bodies; null sets no window. */
  @Column('integer', { nullable: true })
  log_retention_days!: number | null;

  /** Clock the dashboard prints times with. */
  @Column('varchar', { default: '24h' })
  time_format!: TimeFormat;

  /** Gateway limits saved by the super admin; null uses the env var or built-in default. */
  @Column('integer', { nullable: true })
  proxy_concurrency_max!: number | null;

  @Column('integer', { nullable: true })
  proxy_rate_max_requests!: number | null;

  @Column('integer', { nullable: true })
  proxy_ip_rate_max_requests!: number | null;
}

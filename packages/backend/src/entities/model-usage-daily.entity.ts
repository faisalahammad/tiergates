import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Per-model daily usage, summed from Provider Attempts by the rollup worker. */
@Entity('model_usage_daily')
export class ModelUsageDaily {
  @PrimaryColumn('varchar')
  tenant_id!: string;

  @PrimaryColumn('varchar')
  agent_id!: string;

  @PrimaryColumn('date')
  day!: string;

  @PrimaryColumn('varchar')
  model!: string;

  @PrimaryColumn('varchar')
  provider!: string;

  @PrimaryColumn('varchar')
  auth_type!: string;

  /** Client-pinned traffic, hidden on a harness Overview. */
  @PrimaryColumn('boolean')
  direct!: boolean;

  @Column('bigint', { default: 0 })
  input_tokens!: string;

  @Column('bigint', { default: 0 })
  output_tokens!: string;

  @Column('decimal', { precision: 20, scale: 8, default: 0 })
  cost_usd!: string;
}

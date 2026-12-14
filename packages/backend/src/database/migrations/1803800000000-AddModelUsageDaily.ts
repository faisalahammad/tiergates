import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddModelUsageDaily1803800000000 implements MigrationInterface {
  name = 'AddModelUsageDaily1803800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "model_usage_daily" (
        "tenant_id" varchar NOT NULL,
        "agent_id" varchar NOT NULL,
        "day" date NOT NULL,
        "model" varchar NOT NULL,
        "provider" varchar NOT NULL,
        "auth_type" varchar NOT NULL,
        "direct" boolean NOT NULL,
        "input_tokens" bigint NOT NULL DEFAULT 0,
        "output_tokens" bigint NOT NULL DEFAULT 0,
        "cost_usd" numeric(20, 8) NOT NULL DEFAULT 0,
        CONSTRAINT "PK_model_usage_daily" PRIMARY KEY
          ("tenant_id", "day", "agent_id", "model", "provider", "auth_type", "direct"),
        CONSTRAINT "FK_model_usage_daily_agent"
          FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE
      )
    `);
    // Attempts the worker already counted are not picked up again, so copy them
    // here. Same day bucketing as the worker.
    const storageTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    await queryRunner.query(
      `INSERT INTO "model_usage_daily" (
         "tenant_id", "agent_id", "day", "model", "provider", "auth_type", "direct",
         "input_tokens", "output_tokens", "cost_usd"
       )
       SELECT
         pa."tenant_id",
         pa."agent_id",
         (((pa."timestamp" AT TIME ZONE $1) AT TIME ZONE 'UTC')::date),
         pa."model",
         COALESCE(pa."provider", ''),
         COALESCE(pa."auth_type", ''),
         COALESCE(pa."routing_reason" = 'direct', false),
         COALESCE(SUM(pa."input_tokens"), 0),
         COALESCE(SUM(pa."output_tokens"), 0),
         COALESCE(SUM(CASE WHEN pa."cost_usd" >= 0 THEN pa."cost_usd" ELSE 0 END), 0)
       FROM "agent_messages" pa
       WHERE pa."agent_usage_rolled_up_at" IS NOT NULL
         AND pa."model" IS NOT NULL
         AND pa."model" != ''
         AND pa."tenant_id" IS NOT NULL
         AND EXISTS (SELECT 1 FROM "agents" a WHERE a."id" = pa."agent_id")
       GROUP BY 1, 2, 3, 4, 5, 6, 7
       ON CONFLICT DO NOTHING`,
      [storageTimeZone],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "model_usage_daily"`);
  }
}

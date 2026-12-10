import { MigrationInterface, QueryRunner } from 'typeorm';

const COLUMNS = ['proxy_concurrency_max', 'proxy_rate_max_requests', 'proxy_ip_rate_max_requests'];

/**
 * Gateway limits (M203, M201, M202) a self-hosted super admin can save from
 * Instance settings. NULL keeps the env var or built-in default.
 */
export class AddInstanceProxyLimits1803600000000 implements MigrationInterface {
  name = 'AddInstanceProxyLimits1803600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET LOCAL lock_timeout = '5s'`);
    for (const column of COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "install_metadata" ADD COLUMN IF NOT EXISTS "${column}" integer`,
      );
      await queryRunner.query(
        `ALTER TABLE "install_metadata" DROP CONSTRAINT IF EXISTS "CHK_install_metadata_${column}"`,
      );
      await queryRunner.query(
        `ALTER TABLE "install_metadata" ADD CONSTRAINT "CHK_install_metadata_${column}" CHECK ("${column}" IS NULL OR "${column}" > 0)`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET LOCAL lock_timeout = '5s'`);
    for (const column of COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "install_metadata" DROP CONSTRAINT IF EXISTS "CHK_install_metadata_${column}"`,
      );
      await queryRunner.query(`ALTER TABLE "install_metadata" DROP COLUMN IF EXISTS "${column}"`);
    }
  }
}

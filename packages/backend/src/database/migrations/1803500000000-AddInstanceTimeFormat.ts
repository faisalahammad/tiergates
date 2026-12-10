import { MigrationInterface, QueryRunner } from 'typeorm';

/** The 12 or 24 hour clock a self-hosted super admin picks for the dashboard. */
export class AddInstanceTimeFormat1803500000000 implements MigrationInterface {
  name = 'AddInstanceTimeFormat1803500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET LOCAL lock_timeout = '5s'`);
    await queryRunner.query(
      `ALTER TABLE "install_metadata" ADD COLUMN IF NOT EXISTS "time_format" varchar NOT NULL DEFAULT '24h'`,
    );
    await queryRunner.query(
      `ALTER TABLE "install_metadata" DROP CONSTRAINT IF EXISTS "CHK_install_metadata_time_format"`,
    );
    await queryRunner.query(
      `ALTER TABLE "install_metadata" ADD CONSTRAINT "CHK_install_metadata_time_format" CHECK ("time_format" IN ('24h', '12h'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SET LOCAL lock_timeout = '5s'`);
    await queryRunner.query(
      `ALTER TABLE "install_metadata" DROP CONSTRAINT IF EXISTS "CHK_install_metadata_time_format"`,
    );
    await queryRunner.query(`ALTER TABLE "install_metadata" DROP COLUMN IF EXISTS "time_format"`);
  }
}

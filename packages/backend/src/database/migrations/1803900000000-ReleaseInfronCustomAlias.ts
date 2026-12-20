import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `infron` became a built-in provider, so its names are reserved. A custom
 * provider that already holds one would publish the same model ids as Infron.
 * Clearing the alias makes it publish `custom:<uuid>/<model_name>` again.
 */
export class ReleaseInfronCustomAlias1803900000000 implements MigrationInterface {
  name = 'ReleaseInfronCustomAlias1803900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "custom_providers" SET "alias" = NULL WHERE LOWER("alias") IN ('infron', 'infron-ai', 'onerouter')`,
    );
  }

  // The cleared aliases cannot be told apart from ones that were never set.
  public async down(): Promise<void> {}
}

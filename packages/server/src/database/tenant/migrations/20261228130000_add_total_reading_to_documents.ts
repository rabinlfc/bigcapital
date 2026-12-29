import type { Knex } from 'knex';

/**
 * Keep the total read from each document, because recognizing a scan takes seconds.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable(
    'documents',
    /**
     * Existing documents stay empty until their total is first requested.
     */
    (table) => table.json('total_reading').nullable(),
  );
}

/**
 * Remove the stored readings, which can be read again from the files.
 */
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(
    'documents',
    /**
     * Keep the documents themselves intact.
     */
    (table) => table.dropColumn('total_reading'),
  );
}

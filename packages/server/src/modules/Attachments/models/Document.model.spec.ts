import knex, { Knex } from 'knex';
import { DocumentModel } from './Document.model';

describe('Document archived modifier', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex({ client: 'mysql2' });
  });

  afterAll(async () => {
    await db.destroy();
  });

  const buildSql = (archived: boolean): string =>
    DocumentModel.query(db).modify('archived', archived).toKnexQuery().toSQL()
      .sql;

  it('filters the documents attached to a transaction', () => {
    const sql = buildSql(true);

    expect(sql).toContain('where exists (select');
    expect(sql).toContain('`links`.`documentId` = `documents`.`id`');
  });

  it('filters the documents that are not attached yet', () => {
    expect(buildSql(false)).toContain('where not exists (select');
  });
});

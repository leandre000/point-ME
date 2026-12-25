import 'reflect-metadata';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities.js';
import { MIGRATIONS } from './migrations.js';

export const dataSourceOptions = (): DataSourceOptions => ({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  ssl: process.env['DATABASE_SSL'] === 'true',
  entities: ENTITIES,
  migrations: MIGRATIONS,
  synchronize: false, // Schema changes only ever ship as reviewed migrations.
  logging: ['error'],
  extra: { max: 10, idleTimeoutMillis: 10_000 },
});
export default new DataSource(dataSourceOptions());

import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

// Konfiguracja bazy pochodzi z pliku .env, a nie z kodu.
// Bez DB_TYPE=postgres aplikacja działa jak dotąd na pliku SQLite.
export function databaseConfig(): TypeOrmModuleOptions {
  if (process.env.DB_TYPE === 'postgres') {
    return {
      type: 'postgres',
      // postgres://użytkownik:hasło@host:port/baza
      url: process.env.DATABASE_URL,
      autoLoadEntities: true,
      synchronize: true, // tworzy i zmienia tabele z encji (tylko dev!)
      logging: ['query'],
    };
  }
  return {
    type: 'better-sqlite3',
    database: 'filmoteka.sqlite',
    autoLoadEntities: true,
    synchronize: true,
    logging: ['query'],
  };
}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { databaseConfig } from './database.config.js';
import { MoviesModule } from './movies/movies.module.js';

@Module({
  imports: [
    // Wczytuje plik .env do process.env
    ConfigModule.forRoot(),
    // M – połączenie z bazą: SQLite albo PostgreSQL, zależnie od .env
    TypeOrmModule.forRootAsync({ useFactory: databaseConfig }),
    MoviesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MoviesApiController } from './movies-api.controller.js';
import { MoviesController } from './movies.controller.js';
import { MoviesService } from './movies.service.js';
import { Movie } from './movie.entity.js';

// Moduł spina dwa kontrolery (HTML i JSON) z jednym Modelem
@Module({
  imports: [TypeOrmModule.forFeature([Movie])],
  controllers: [MoviesController, MoviesApiController],
  providers: [MoviesService],
})
export class MoviesModule {}

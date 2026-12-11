import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { CreateMovieInput } from './movie.entity.js';
import { MoviesService } from './movies.service.js';

// C – drugi kontroler na tym samym Modelu. Zwraca JSON zamiast widoku EJS.
// MoviesService nie zmienia się ani o linię.
@Controller('api/movies')
export class MoviesApiController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get()
  async list(@Query('genre') genre?: string) {
    return this.moviesService.findAll(typeof genre === 'string' ? genre : undefined);
  }

  // 'stats' przed ':id', inaczej ParseIntPipe dostanie "stats"
  @Get('stats')
  async stats() {
    return this.moviesService.stats();
  }

  @Get(':id')
  async show(@Param('id', ParseIntPipe) id: number) {
    const movie = await this.moviesService.findOne(id);
    if (!movie) throw new NotFoundException(`Brak filmu o id ${id}`);
    return movie;
  }

  // 201 Created; błąd walidacji: 400 z listą komunikatów
  @Post()
  async create(@Body() body: CreateMovieInput) {
    const result = await this.moviesService.create(body);
    if (!result.ok) throw new BadRequestException(result.errors);
    return result.movie;
  }

  @Put(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: CreateMovieInput) {
    const result = await this.moviesService.update(id, body);
    if (!result) throw new NotFoundException(`Brak filmu o id ${id}`);
    if (!result.ok) throw new BadRequestException(result.errors);
    return result.movie;
  }

  // 204 No Content: usunięto, odpowiedź bez treści
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.moviesService.remove(id))) {
      throw new NotFoundException(`Brak filmu o id ${id}`);
    }
  }
}

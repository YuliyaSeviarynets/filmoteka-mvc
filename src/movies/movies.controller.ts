import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Redirect,
  Render,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type { CreateMovieInput } from './movie.entity.js';
import { ALLOWED_RATINGS, MOVIE_GENRES, MoviesService } from './movies.service.js';

// C – "chudy" kontroler: odbiera żądanie, pyta Model, wybiera Widok.
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  // Dane do widoku listy (używane przy GET i przy błędach POST)
  private async listPage(opts: { errors?: string[]; values?: CreateMovieInput; genre?: string } = {}) {
    return {
      title: 'Filmy',
      movies: await this.moviesService.findAll(opts.genre),
      stats: await this.moviesService.stats(),
      genres: MOVIE_GENRES,
      ratings: ALLOWED_RATINGS,
      filter: opts.genre ?? '',
      errors: opts.errors ?? [],
      values: opts.values ?? {},
    };
  }

  @Get()
  @Render('movies/index')
  async list(@Query('genre') genre?: string) {
    return this.listPage({ genre: typeof genre === 'string' ? genre : undefined });
  }

  @Post()
  async create(@Body() body: CreateMovieInput, @Res() res: Response) {
    const result = await this.moviesService.create(body);
    if (result.ok) {
      // Post/Redirect/Get: odświeżenie strony nie doda filmu drugi raz
      return res.redirect('/movies');
    }
    return res.status(400).render('movies/index', await this.listPage({ errors: result.errors, values: body }));
  }

  @Get(':id')
  @Render('movies/show')
  async show(@Param('id', ParseIntPipe) id: number) {
    const movie = await this.moviesService.findOne(id);
    if (!movie) throw new NotFoundException(`Brak filmu o id ${id}`);
    return { title: movie.title, movie };
  }

  @Get(':id/edit')
  @Render('movies/edit')
  async editForm(@Param('id', ParseIntPipe) id: number) {
    const movie = await this.moviesService.findOne(id);
    if (!movie) throw new NotFoundException(`Brak filmu o id ${id}`);
    return {
      title: 'Edycja filmu',
      movie,
      genres: MOVIE_GENRES,
      ratings: ALLOWED_RATINGS,
      errors: [],
      values: movie,
    };
  }

  @Post(':id/edit')
  async edit(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateMovieInput,
    @Res() res: Response,
  ) {
    const result = await this.moviesService.update(id, body);
    if (!result) throw new NotFoundException(`Brak filmu o id ${id}`);
    if (result.ok) return res.redirect(`/movies/${id}`);
    return res.status(400).render('movies/edit', {
      title: 'Edycja filmu',
      movie: await this.moviesService.findOne(id),
      genres: MOVIE_GENRES,
      ratings: ALLOWED_RATINGS,
      errors: result.errors,
      values: body,
    });
  }

  @Post(':id/toggle')
  @Redirect('/movies')
  async toggle(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.moviesService.toggle(id))) throw new NotFoundException();
  }

  @Post(':id/delete')
  @Redirect('/movies')
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.moviesService.remove(id))) throw new NotFoundException();
  }
}

import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { CreateMovieInput, CreateResult, Movie, MovieStats } from './movie.entity.js';

export const MOVIE_GENRES = ['dramat', 'komedia', 'thriller', 'fantastyka', 'dokument'];
export const ALLOWED_RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const FIRST_YEAR = 1888; // rok pierwszego zachowanego filmu
export const RECOMMENDED_RATING = 7; // reguła: od tej oceny film jest „polecany”

type Valid = { title: string; genre: string; year: number; rating: number | null; watched: boolean };

// M – logika biznesowa i dane. Repozytorium TypeORM, bez wiedzy o HTML i HTTP.
@Injectable()
export class MoviesService implements OnModuleInit {
  constructor(@InjectRepository(Movie) private readonly movies: Repository<Movie>) {}

  // Dane startowe wpisujemy tylko do pustej tabeli
  async onModuleInit() {
    if ((await this.movies.count()) > 0) return;
    await this.movies.save([
      { title: 'Incepcja', genre: 'fantastyka', year: 2010, rating: 9, watched: true },
      { title: 'Skazani na Shawshank', genre: 'dramat', year: 1994, rating: 10, watched: true },
      { title: 'Shrek', genre: 'komedia', year: 2001, rating: 7, watched: true },
      { title: 'Pulp Fiction', genre: 'thriller', year: 1994, rating: null, watched: false },
      { title: 'Planeta Ziemia', genre: 'dokument', year: 2006, rating: null, watched: false },
    ]);
  }

  findAll(genre?: string): Promise<Movie[]> {
    return this.movies.find({ where: genre ? { genre } : {}, order: { id: 'ASC' } });
  }

  findOne(id: number): Promise<Movie | null> {
    return this.movies.findOneBy({ id });
  }

  // Walidacja biznesowa jest w Modelu, a nie w kontrolerze ani w widoku
  async create(input: CreateMovieInput): Promise<CreateResult> {
    const checked = await this.validate(input);
    if (!checked.ok) return checked;
    const movie = await this.movies.save(this.movies.create(checked.value));
    return { ok: true, movie };
  }

  // Edycja korzysta z tej samej walidacji co dodawanie
  async update(id: number, input: CreateMovieInput): Promise<CreateResult | undefined> {
    const movie = await this.findOne(id);
    if (!movie) return undefined;
    const checked = await this.validate(input, id);
    if (!checked.ok) return checked;
    Object.assign(movie, checked.value);
    return { ok: true, movie: await this.movies.save(movie) };
  }

  // Oznaczenie jako obejrzany / nieobejrzany.
  // Reguła: film nieobejrzany nie może mieć oceny, więc cofnięcie czyści ocenę.
  async toggle(id: number): Promise<Movie | null> {
    const movie = await this.findOne(id);
    if (!movie) return null;
    movie.watched = !movie.watched;
    if (!movie.watched) movie.rating = null;
    return this.movies.save(movie);
  }

  async remove(id: number): Promise<boolean> {
    const result = await this.movies.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async stats(): Promise<MovieStats> {
    const total = await this.movies.count();
    const watched = await this.movies.countBy({ watched: true });
    const rated = await this.movies.findBy({ rating: Not(IsNull()) });
    const ratings = rated.map((m) => m.rating as number);
    const all = await this.movies.find();

    const counts = new Map<string, number>();
    for (const movie of all) counts.set(movie.genre, (counts.get(movie.genre) ?? 0) + 1);
    const byGenre = [...counts]
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));

    const average = this.average(ratings);
    return {
      total,
      watched,
      progress: total ? Math.round((watched / total) * 100) : 0,
      recommended: ratings.filter((r) => r >= RECOMMENDED_RATING).length,
      averageRating: average === null ? null : Math.round(average * 100) / 100,
      byGenre,
    };
  }

  private async validate(
    input: CreateMovieInput,
    ignoreId?: number,
  ): Promise<{ ok: true; value: Valid } | { ok: false; errors: string[] }> {
    const title = String(input.title ?? '').trim();
    const genre = String(input.genre ?? '').trim();
    const yearText = String(input.year ?? '').trim();
    const ratingText = String(input.rating ?? '').trim();
    const watched = input.watched === true || input.watched === 'on' || input.watched === 'true';
    const errors: string[] = [];

    if (title.length < 3 || title.length > 80) {
      errors.push('Tytuł musi mieć od 3 do 80 znaków.');
    }
    const all = await this.movies.find();
    if (all.some((m) => m.id !== ignoreId && m.title.toLowerCase() === title.toLowerCase())) {
      errors.push('Film o takim tytule już jest w kolekcji.');
    }

    if (!MOVIE_GENRES.includes(genre)) {
      errors.push(`Gatunek musi być jednym z: ${MOVIE_GENRES.join(', ')}.`);
    }

    const maxYear = new Date().getFullYear();
    const year = Number(yearText);
    if (yearText === '' || !Number.isInteger(year) || year < FIRST_YEAR || year > maxYear) {
      errors.push(`Rok musi być liczbą całkowitą od ${FIRST_YEAR} do ${maxYear}.`);
    }

    let rating: number | null = null;
    if (ratingText !== '') {
      rating = Number(ratingText);
      if (!ALLOWED_RATINGS.includes(rating)) {
        errors.push(`Ocena musi być liczbą od ${ALLOWED_RATINGS[0]} do ${ALLOWED_RATINGS.at(-1)}.`);
      } else if (!watched) {
        errors.push('Ocenić można tylko film, który został obejrzany.');
      }
    }

    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, value: { title, genre, year, rating, watched } };
  }

  private average(values: number[]): number | null {
    return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
  }
}

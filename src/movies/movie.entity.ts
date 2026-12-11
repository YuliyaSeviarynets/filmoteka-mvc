import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// M – struktura danych i opis tabeli "movie" w bazie.
// Klasa nie wie nic o HTML, adresach URL ani o HTTP.
@Entity()
export class Movie {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 80 })
  title: string;

  // pole do grupowania i filtrowania listy
  @Column({ length: 20 })
  genre: string;

  // pole liczbowe
  @Column({ type: 'int' })
  year: number;

  @Column({ type: 'real', nullable: true })
  rating: number | null;

  @Column({ default: false })
  watched: boolean;
}

// Dane z formularza albo z API (formularz zawsze wysyła tekst)
export interface CreateMovieInput {
  title?: string;
  genre?: string;
  year?: string | number;
  rating?: string | number;
  watched?: boolean | string;
}

export type CreateResult =
  | { ok: true; movie: Movie }
  | { ok: false; errors: string[] };

// Statystyki liczy Model. Widok HTML i API JSON tylko je pokazują.
export interface MovieStats {
  total: number;
  watched: number;
  progress: number; // procent obejrzanych filmów
  recommended: number; // filmy z oceną od RECOMMENDED_RATING
  averageRating: number | null;
  byGenre: { genre: string; count: number }[];
}

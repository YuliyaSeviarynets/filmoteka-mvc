import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreateMovieInput, Movie } from './movie.entity.js';
import { MoviesService } from './movies.service.js';

// Test działa na prawdziwym serwisie i pustej bazie w pamięci.
// Dane startowe (onModuleInit) nie są wpisywane, więc każdy test dodaje własne filmy.
describe('MoviesService', () => {
  let moduleRef: TestingModule;
  let service: MoviesService;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Movie],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([Movie]),
      ],
      providers: [MoviesService],
    }).compile();
    service = moduleRef.get(MoviesService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  // Pomocnik: dodaje film z poprawnymi danymi, nadpisane pola podane w extra
  async function addMovie(title: string, extra: CreateMovieInput = {}): Promise<Movie> {
    const result = await service.create({ title, genre: 'dramat', year: '2000', ...extra });
    if (!result.ok) throw new Error(result.errors.join('; '));
    return result.movie;
  }

  describe('statystyki', () => {
    it('pusta kolekcja: zera i brak średniej', async () => {
      const stats = await service.stats();
      expect(stats.total).toBe(0);
      expect(stats.progress).toBe(0);
      expect(stats.averageRating).toBeNull();
      expect(stats.recommended).toBe(0);
    });

    it('średnia ocen zaokrąglona do 2 miejsc po przecinku', async () => {
      await addMovie('Film pierwszy', { rating: '8', watched: true });
      await addMovie('Film drugi', { rating: '9', watched: true });
      await addMovie('Film trzeci', { rating: '9', watched: true });
      const stats = await service.stats();
      expect(stats.averageRating).toBe(8.67);
    });

    it('polecany: ocena 7 się liczy, ocena 6 nie', async () => {
      await addMovie('Film siódemka', { rating: '7', watched: true });
      await addMovie('Film szóstka', { rating: '6', watched: true });
      const stats = await service.stats();
      expect(stats.recommended).toBe(1);
    });

    it('postęp to procent obejrzanych filmów', async () => {
      await addMovie('Film jeden', { watched: true });
      await addMovie('Film dwa');
      await addMovie('Film trzy');
      const stats = await service.stats();
      expect(stats.watched).toBe(1);
      expect(stats.progress).toBe(33);
    });

    it('byGenre: najliczniejsze gatunki na górze', async () => {
      await addMovie('Solaris', { genre: 'fantastyka' });
      await addMovie('Lalka', { genre: 'dramat' });
      await addMovie('Diuna', { genre: 'fantastyka' });
      const stats = await service.stats();
      expect(stats.byGenre).toEqual([
        { genre: 'fantastyka', count: 2 },
        { genre: 'dramat', count: 1 },
      ]);
    });

    it('findAll filtruje po gatunku', async () => {
      await addMovie('Komedia kinowa', { genre: 'komedia' });
      await addMovie('Dramat rodzinny', { genre: 'dramat' });
      const movies = await service.findAll('komedia');
      expect(movies.map((m) => m.title)).toEqual(['Komedia kinowa']);
    });
  });

  describe('walidacja', () => {
    it('zbiera wszystkie błędy naraz', async () => {
      const result = await service.create({ title: 'ab', genre: 'western', year: '1800' });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors).toHaveLength(3);
    });

    it('duplikat tytułu bez względu na wielkość liter', async () => {
      await addMovie('Incepcja');
      const result = await service.create({ title: 'incepcja', genre: 'dramat', year: '2010' });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toEqual(['Film o takim tytule już jest w kolekcji.']);
      }
    });

    it('rok z przyszłości jest odrzucony', async () => {
      const nextYear = String(new Date().getFullYear() + 1);
      const result = await service.create({ title: 'Film z przyszłości', genre: 'dramat', year: nextYear });
      expect(result.ok).toBe(false);
    });

    it('ocena bez obejrzenia jest odrzucona', async () => {
      const result = await service.create({
        title: 'Nieobejrzany film',
        genre: 'dramat',
        year: '2000',
        rating: '8',
        watched: false,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toEqual(['Ocenić można tylko film, który został obejrzany.']);
      }
    });

    it('ocena 7,5 jest odrzucona (tylko całe liczby)', async () => {
      const result = await service.create({
        title: 'Film z połówką',
        genre: 'dramat',
        year: '2000',
        rating: '7.5',
        watched: true,
      });
      expect(result.ok).toBe(false);
    });

    it('pusta ocena zapisuje się jako brak oceny (null)', async () => {
      const movie = await addMovie('Film bez oceny', { rating: '' });
      expect(movie.rating).toBeNull();
    });

    it('pole obejrzany z formularza ("on") działa jak true', async () => {
      const movie = await addMovie('Film z formularza', { rating: '8', watched: 'on' });
      expect(movie.watched).toBe(true);
      expect(movie.rating).toBe(8);
    });

    it('edycja z tym samym tytułem nie jest traktowana jak duplikat', async () => {
      const movie = await addMovie('Film do edycji');
      const result = await service.update(movie.id, {
        title: 'Film do edycji',
        genre: 'komedia',
        year: '2001',
        rating: '8',
        watched: true,
      });
      expect(result?.ok).toBe(true);
      const after = await service.findOne(movie.id);
      expect(after?.genre).toBe('komedia');
      expect(after?.rating).toBe(8);
    });
  });

  describe('reguły stanu', () => {
    it('cofnięcie „obejrzany” czyści ocenę', async () => {
      const movie = await addMovie('Film oceniony', { rating: '9', watched: true });
      const toggled = await service.toggle(movie.id);
      expect(toggled?.watched).toBe(false);
      expect(toggled?.rating).toBeNull();
    });

    it('toggle nieistniejącego filmu zwraca null', async () => {
      expect(await service.toggle(999)).toBeNull();
    });
  });
});

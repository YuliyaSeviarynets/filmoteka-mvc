# Filmoteka – aplikacja webowa w architekturze MVC

Aplikacja do prowadzenia kolekcji filmów: lista z filtrowaniem po gatunku, dodawanie, edycja, oznaczanie jako obejrzany i usuwanie, a także drugi widok w postaci API JSON. Zbudowana w **NestJS + EJS + TypeORM**, z bazą **SQLite** lub **PostgreSQL** wybieraną plikiem `.env`.

## Stos technologiczny

| Warstwa | Technologia | Rola w MVC |
|---|---|---|
| Model | encja `Movie`, `MoviesService`, TypeORM | dane, reguły biznesowe, walidacja, statystyki |
| Controller | `MoviesController` (HTML), `MoviesApiController` (JSON) | odbiór żądania, wywołanie Modelu, wybór widoku lub odpowiedzi |
| View | szablony `views/*.ejs` | wyświetlanie danych przekazanych przez kontroler |
| Baza | SQLite (domyślnie) lub PostgreSQL | przechowywanie danych |
| Testy | Vitest, baza SQLite w pamięci | sprawdzanie reguł serwisu |

## Dokumentacja

Pełna dokumentacja projektowa (wymagania, architektura, model danych, reguły, API, testy, instrukcja) znajduje się w `docs/Dokumentacja_projektowa.docx`.

## Dziedzina i encja

Encja `Movie` (tabela `movie`):

| Pole | Typ | Opis |
|---|---|---|
| `id` | liczba, klucz główny | nadawany przez bazę |
| `title` | tekst, 3–80 znaków | tytuł, unikalny bez względu na wielkość liter |
| `genre` | tekst, z listy | **pole do grupowania**: dramat, komedia, thriller, fantastyka, dokument |
| `year` | liczba całkowita | **pole liczbowe**: od 1888 do bieżącego roku |
| `rating` | liczba lub brak | ocena 1–10 (tylko całe liczby), może być pusta |
| `watched` | tak/nie | czy film został obejrzany |

## Reguły biznesowe (w `MoviesService`)

1. **Walidacja zapisu** (dodawanie i edycja używają tej samej metody `validate()`): tytuł, gatunek z listy, rok z zakresu, ocena z zakresu. Błędy zbierane są wszystkie naraz.
2. **Unikalność tytułu** bez względu na wielkość liter. Edytowany film nie jest traktowany jako duplikat samego siebie.
3. **Ocenić można tylko obejrzany film.** Ocena przy `watched = false` jest odrzucana.
4. **Cofnięcie „obejrzany” czyści ocenę**, bo nieobejrzany film nie może mieć oceny.
5. **Film „polecany”** to film z oceną co najmniej 7 (stała `RECOMMENDED_RATING`).
6. **Statystyki** (`stats()`): liczba filmów, liczba obejrzanych, postęp w procentach, liczba polecanych, średnia ocen (zaokrąglona do 2 miejsc), liczba filmów w każdym gatunku.

Widok i API tylko wyświetlają wartości policzone przez serwis. Żadna reguła nie jest powtórzona w szablonie.

## Adresy aplikacji

### Widoki HTML

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| GET | `/` | przekierowanie na listę | 302 → `/movies` |
| GET | `/movies` | lista, statystyki, filtr `?genre=` | widok `movies/index` |
| POST | `/movies` | dodaje film | 302 → `/movies` albo 400 z błędami w widoku |
| GET | `/movies/:id` | szczegóły filmu | widok `movies/show`, 404 gdy brak |
| GET | `/movies/:id/edit` | formularz edycji | widok `movies/edit`, 404 gdy brak |
| POST | `/movies/:id/edit` | zapis zmian | 302 → `/movies/:id` albo 400 z błędami |
| POST | `/movies/:id/toggle` | obejrzany / nieobejrzany | 302 → `/movies` |
| POST | `/movies/:id/delete` | usuwa film | 302 → `/movies`, 404 gdy brak |

### API JSON

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| GET | `/api/movies` | lista (opcjonalnie `?genre=`) | 200, JSON |
| GET | `/api/movies/stats` | statystyki i reguły | 200, JSON |
| GET | `/api/movies/:id` | jeden film | 200, albo 404 |
| POST | `/api/movies` | dodaje film (treść JSON) | 201, albo 400 z listą błędów |
| PUT | `/api/movies/:id` | edytuje film (ta sama walidacja) | 200, 400 albo 404 |
| DELETE | `/api/movies/:id` | usuwa film | 204, albo 404 |

Przykład: `POST /api/movies` z treścią `{"title": "Matrix", "genre": "fantastyka", "year": 1999, "rating": 8, "watched": true}`.

## Struktura projektu

```
filmoteka-mvc/
  src/
    main.ts                    ← start aplikacji, konfiguracja widoków EJS
    app.module.ts              ← ConfigModule + połączenie z bazą + MoviesModule
    app.controller.ts          ← „/” przekierowuje na listę
    database.config.ts         ← wybór SQLite / PostgreSQL na podstawie .env
    movies/
      movie.entity.ts          ← M: encja Movie i typy
      movies.service.ts        ← M: reguły, walidacja, statystyki, repozytorium
      movies.service.spec.ts   ← testy reguł (npm test)
      movies.controller.ts     ← C: strony HTML
      movies-api.controller.ts ← C: API JSON
      movies.module.ts         ← spina kontrolery i serwis
  views/
    partials/                  ← nagłówek i stopka
    movies/                    ← V: index, show, edit, _form
  public/style.css
  .env.example                 ← wzór konfiguracji (commitowany)
  filmoteka-api.postman_collection.json  ← kolekcja Postmana do testów API
```

## Uruchomienie

Wymagania: Node.js 22 lub nowszy, npm. Dla PostgreSQL także działający serwer PostgreSQL.

```bash
npm install
npm run start:dev
```

Aplikacja działa pod adresem http://localhost:3000.

### Wariant 1: SQLite (domyślny)

Nie trzeba niczego konfigurować. Plik `filmoteka.sqlite` powstaje w katalogu projektu i jest w `.gitignore`. Bez zmiennej `DB_TYPE=postgres` aplikacja używa SQLite.

### Wariant 2: PostgreSQL

1. Utwórz użytkownika i bazę (psql, jako `postgres`):

   ```sql
   CREATE USER filmoteka WITH PASSWORD 'filmoteka';
   CREATE DATABASE filmoteka OWNER filmoteka;
   ```

   Albo jednym poleceniem Dockera:

   ```bash
   docker run -d --name filmoteka-db -e POSTGRES_USER=filmoteka \
     -e POSTGRES_PASSWORD=filmoteka -e POSTGRES_DB=filmoteka -p 5432:5432 postgres:18
   ```

2. Skopiuj wzór konfiguracji i ustaw połączenie:

   ```bash
   cp .env.example .env
   ```

   Zawartość `.env`:

   ```
   DB_TYPE=postgres
   DATABASE_URL=postgres://filmoteka:filmoteka@localhost:5432/filmoteka
   ```

3. Uruchom `npm run start:dev`. Tabela `movie` i dane startowe powstaną automatycznie.

Żadna zmiana w kodzie nie jest potrzebna. Przejście z SQLite na PostgreSQL to zmiana konfiguracji.

## Testy

```bash
npm test
```

Testy uruchamiają prawdziwy `MoviesService` na pustej bazie SQLite w pamięci. Sprawdzają m.in.:

- średnią ocen i zaokrąglenie,
- próg „polecany” (ocena 7 się liczy, 6 nie),
- zbieranie wszystkich błędów naraz,
- duplikat tytułu bez względu na wielkość liter,
- odrzucenie oceny bez obejrzenia i oceny spoza skali,
- edycję bez fałszywego duplikatu,
- czyszczenie oceny po cofnięciu „obejrzany”.

Testy na SQLite nie wychwytują wszystkich różnic względem PostgreSQL. Po zmianie bazy warto przejść kolekcję Postmana.

## Postman

Plik `filmoteka-api.postman_collection.json` zawiera żądania do API. Import: Postman → Import → wybierz plik. Zmienna `baseUrl` to adres serwera (domyślnie `http://localhost:3000`).

## Kontrola granic MVC

- [x] Dane i reguły są tylko w `MoviesService`.
- [x] Kontrolery tylko odbierają żądanie, wołają serwis i wybierają widok lub odpowiedź.
- [x] Każdy udany zapis HTML kończy się przekierowaniem (PRG).
- [x] Widoki nie mają zapytań do bazy ani obliczeń. Wyświetlają `stats` i listy z kontrolera.
- [x] Dane od użytkownika są wyświetlane przez `<%= %>`, więc są escapowane.
- [x] Zmiana danych tylko przez POST, nigdy przez link GET.
- [x] API i strony HTML korzystają z tego samego serwisu.

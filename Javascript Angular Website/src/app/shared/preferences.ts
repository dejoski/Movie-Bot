export interface Movie {
  tmdbId: number;
  original_title: string;
  original_language: string;
  release_date: string;
  popularity: number;
  poster_path: string;
}

export function validName(name: unknown): name is string {
  return typeof name === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(name);
}

export function moviesOnly(source: Movie[]) {
  const used = new Set<number>();
  return source.filter(movie => {
    if (!movie || !Number.isSafeInteger(movie.tmdbId) || movie.tmdbId <= 0 ||
      !movie.original_title || used.has(movie.tmdbId)) return false;
    used.add(movie.tmdbId);
    return true;
  });
}

export function poster(movie: Movie) {
  return movie && movie.poster_path ?
    'https://image.tmdb.org/t/p/w342/' + movie.poster_path.replace(/^\/+/, '') : '';
}

function year(movie: Movie) {
  const matched = String(movie.release_date).match(/\b(?:19|20)\d{2}\b/);
  return matched ? Number(matched[0]) : 0;
}

export class Preferences {
  readonly votes = new Map<number, number>();
  index = 0;

  readonly movies: Movie[];

  constructor(movies: Movie[], saved = '') {
    this.movies = movies;
    try {
      const data = JSON.parse(saved);
      if (!Array.isArray(data.votes)) return;
      const ids = new Set(movies.map(movie => movie.tmdbId));
      for (const vote of data.votes) {
        if (vote && ids.has(vote.tmdbId) && (vote.like === 1 || vote.like === -1)) {
          this.votes.set(vote.tmdbId, vote.like);
        }
      }
      if (Number.isInteger(data.index)) this.index = Math.max(0, Math.min(data.index, movies.length));
    } catch { /* A new or invalid draft starts at the first title. */ }
  }

  get current() { return this.movies[this.index]; }

  rate(value: number) {
    if (!this.current || ![-1, 0, 1].includes(value)) return;
    if (value === 0) this.votes.delete(this.current.tmdbId);
    else this.votes.set(this.current.tmdbId, value);
    this.index++;
  }

  previous() { this.index = Math.max(0, this.index - 1); }

  payload() {
    return Array.from(this.votes, ([tmdbId, like]) => ({ tmdbId, like }));
  }

  save() { return JSON.stringify({ index: this.index, votes: this.payload() }); }

  // Offline suggestions use language, release year and popularity from the
  // bundled catalogue. They do not claim to reproduce the Flask model.
  suggestions() {
    const rated = this.movies.filter(movie => this.votes.has(movie.tmdbId));
    if (!rated.length) return [];
    return this.movies.filter(movie => !this.votes.has(movie.tmdbId))
      .map(movie => {
        const release = year(movie);
        const points = rated.reduce((total, other) => {
          const language = movie.original_language && movie.original_language === other.original_language ? 1 : 0;
          const era = release && Math.abs(release - year(other)) <= 4 ? 1 : 0;
          return total + (this.votes.get(other.tmdbId) || 0) * (language + era);
        }, 0);
        return { movie, points };
      })
      .sort((a, b) => b.points - a.points || b.movie.popularity - a.movie.popularity)
      .slice(0, 30).map(entry => entry.movie);
  }
}

export const draftKey = 'movie-bot.preferences.v1';

export function restore(movies: Movie[]) {
  try { return new Preferences(movies, sessionStorage.getItem(draftKey) || ''); }
  catch { return new Preferences(movies); }
}

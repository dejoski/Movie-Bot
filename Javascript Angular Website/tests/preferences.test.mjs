import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {moviesOnly, Preferences, validName} from '../src/app/shared/preferences.ts';

const movies = moviesOnly(JSON.parse(readFileSync(new URL('../src/assets/movies.json', import.meta.url))));

test('the bundled catalogue has usable titles and unique movie IDs', () => {
  assert.ok(movies.length > 1000);
  assert.equal(new Set(movies.map(movie => movie.tmdbId)).size, movies.length);
  assert.deepEqual(moviesOnly([null, {}, movies[0], movies[0]]), [movies[0]]);
});

test('training includes the final vote and overwrites or clears previous choices', () => {
  const session = new Preferences(movies.slice(0, 2));
  session.previous();
  session.rate(1);
  session.rate(-1);
  session.rate(1);
  assert.equal(session.current, undefined);
  assert.deepEqual(session.payload(), [
    {tmdbId: movies[0].tmdbId, like: 1}, {tmdbId: movies[1].tmdbId, like: -1}
  ]);
  session.previous();
  session.rate(1);
  assert.equal(session.votes.size, 2);
  session.previous();
  session.rate(0);
  assert.equal(session.votes.size, 1);
});

test('drafts recover votes and local picks never include rated titles', () => {
  const session = new Preferences(movies, 'bad data');
  session.rate(-1);
  session.rate(1);
  const restored = new Preferences(movies, session.save());
  assert.deepEqual(restored.payload(), session.payload());
  assert.equal(restored.current.tmdbId, session.current.tmdbId);
  const suggestions = restored.suggestions();
  assert.equal(suggestions.length, 30);
  assert.ok(suggestions.every(item => !session.votes.has(item.tmdbId)));
});

test('a positive match outweighs raw popularity and profile names are bounded', () => {
  const films = ['en', 'en', 'fr'].map((language, index) => ({
    tmdbId: index + 1, original_language: language, release_date: '2022', popularity: index * 100
  }));
  const session = new Preferences(films);
  session.rate(1);
  assert.equal(session.suggestions()[0].tmdbId, 2);
  assert.equal(validName('group_12'), true);
  assert.equal(validName('bad/name'), false);
  assert.equal(validName(''), false);
});

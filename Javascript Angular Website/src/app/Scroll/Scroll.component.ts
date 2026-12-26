import { Component, HostListener, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize, switchMap, timeout } from 'rxjs/operators';
import { HttpService } from '../shared/http.service';
import { draftKey, Movie, moviesOnly, poster, Preferences, restore, validName } from '../shared/preferences';

@Component({
  selector: 'Scroll-component',
  templateUrl: './Scroll.component.html',
  styleUrls: ['./Scroll.component.css']
})
export class ScrollComponent implements OnInit {
  session = new Preferences([]);
  username = '';
  loading = false;
  submitted = false;
  local = false;
  suggestions: Movie[] = [];
  error = '';
  saved = true;
  poster = poster;

  constructor(private http: HttpClient, private service: HttpService, private router: Router) {}

  ngOnInit() {
    this.loading = true;
    this.error = '';
    this.http.get<Movie[]>('assets/movies.json').pipe(timeout(30000)).subscribe(data => {
      this.loading = false;
      const movies = Array.isArray(data) ? moviesOnly(data) : [];
      this.session = restore(movies);
      if (!movies.length) this.error = 'No movies were available.';
    }, () => {
      this.loading = false;
      this.error = 'Could not load the movie catalogue.';
    });
  }

  @HostListener('document:keydown', ['$event'])
  keyboard(event: KeyboardEvent) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || this.submitted || this.local ||
      (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) return;
    if (event.key === '1') this.previous();
    if (event.key === '2') this.rate(1);
    if (event.key === '3') this.rate(-1);
    if (event.key === '4') this.rate(0);
  }

  save() {
    try {
      sessionStorage.setItem(draftKey, this.session.save());
      this.saved = true;
    } catch { this.saved = false; }
  }

  previous() { this.session.previous(); this.save(); }
  rate(value: number) { this.session.rate(value); this.save(); }

  reset() {
    if (!window.confirm('Clear your ratings in this tab?')) return;
    this.session = new Preferences(this.session.movies);
    this.save();
    this.error = '';
  }

  suggest() {
    this.suggestions = this.session.suggestions();
    this.local = true;
  }

  train() {
    if (this.submitted || !this.session.votes.size) return;
    const username = this.username.trim();
    if (!validName(username)) {
      this.error = 'Use 1–48 letters, numbers, underscores or hyphens for the public profile.';
      return;
    }
    this.error = '';
    this.submitted = true;
    const form = new FormData();
    form.append('data', JSON.stringify(this.session.payload()));
    form.append('username', username);
    this.service.SendGet('/api/v2/users').pipe(
      timeout(15000),
      switchMap(users => {
        if (!Array.isArray(users)) throw new Error('profiles');
        if (users.includes(username)) throw new Error('taken');
        return this.service.SendPost('/api/v2/test_response', form).pipe(timeout(180000));
      }),
      finalize(() => this.submitted = false)
    ).subscribe(result => {
      if (result === 'success') this.router.navigate(['/results'], { queryParams: { username } });
      else this.error = 'Training was not confirmed. Your ratings are still here.';
    }, error => {
      this.error = error && error.message === 'taken' ? 'That profile already exists. Choose another name.' :
        'Training could not be confirmed. Check results before retrying or use local suggestions.';
    });
  }
}

import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { HttpService } from '../shared/http.service';
import { Movie, moviesOnly, poster, validName } from '../shared/preferences';

@Component({
  selector: 'results-component',
  templateUrl: './results.component.html',
  styleUrls: ['./results.component.css']
})
export class ResultsComponent implements OnInit, OnDestroy {
  username = '';
  choices: string[] = [];
  profiles: string[] = [];
  movies: Movie[] = [];
  index = 0;
  busy = false;
  error = '';
  poster = poster;
  private routeChanges = new Subscription();
  private request = new Subscription();

  constructor(private http: HttpClient, private service: HttpService,
              private route: ActivatedRoute, private router: Router) {}

  get current() { return this.movies[this.index]; }

  ngOnInit() {
    this.routeChanges = this.route.queryParams.subscribe(params => {
      this.username = params.username || '';
      this.load();
    });
  }

  ngOnDestroy() {
    this.routeChanges.unsubscribe();
    this.request.unsubscribe();
  }

  fail(message: string) {
    this.busy = false;
    this.error = message;
  }

  load() {
    this.request.unsubscribe();
    this.movies = [];
    this.index = 0;
    this.error = '';
    this.busy = true;
    if (!this.username) {
      this.request = this.service.SendGet('/api/v2/users').pipe(timeout(15000)).subscribe(data => {
        this.busy = false;
        this.profiles = Array.isArray(data) ? data.filter(validName) : [];
        this.choices = [];
        if (!this.profiles.length) this.fail('No profiles available yet.');
      }, () => this.fail('Profiles unavailable. Local suggestions are still available on the ratings page.'));
      return;
    }
    if (!validName(this.username)) return this.fail('Invalid profile name.');
    const path = 'assets/predictions/' + encodeURIComponent(this.username) + '-Predictions.json';
    this.request = this.http.get<Movie[]>(path).pipe(timeout(15000)).subscribe(data => {
      this.busy = false;
      this.movies = Array.isArray(data) ? moviesOnly(data) : [];
      if (!this.movies.length) this.fail('No recommendations are ready yet.');
    }, () => this.fail('Recommendations unavailable. Retry when training finishes.'));
  }

  view(username: string) {
    this.busy = false;
    if (!validName(username)) return this.fail('Could not find this profile.');
    this.router.navigate(['/results'], { queryParams: { username } });
  }

  combine() {
    if (this.busy || !this.choices || !this.choices.length) return;
    if (this.choices.length === 1) return this.view(this.choices[0]);
    const body = new FormData();
    body.append('users', JSON.stringify(this.choices.map(name => ({ name }))));
    this.busy = true;
    this.error = '';
    this.request = this.service.SendPost('/api/v2/combine', body).pipe(timeout(30000))
      .subscribe(name => this.view(name), () => this.fail('Could not combine these profiles.'));
  }

  watched(like: number) {
    if (this.busy || !this.current) return;
    const form = new FormData();
    form.append('feedback', JSON.stringify({ tmdbId: this.current.tmdbId, like, username: this.username }));
    this.busy = true;
    this.error = '';
    this.request = this.service.SendPost('/api/v2/watched', form).pipe(timeout(15000)).subscribe(result => {
      this.busy = false;
      if (result !== 'success') return this.fail('Could not confirm your rating.');
      this.movies.splice(this.index, 1);
      this.index = Math.max(0, Math.min(this.index, this.movies.length - 1));
    }, () => this.fail('Could not confirm your rating. This recommendation is still here.'));
  }
}

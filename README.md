# Movie-Bot
Flask/Angular Website, choose movies and AI predicts movies, combine with others

See website: https://xtrodev.info/angular/

Screenshots: https://i.vgy.me/PJ8dHd.jpg

![Screenshot](https://i.vgy.me/PJ8dHd.jpg)

### Local recommendations

Open the Angular app and choose **Rate movies**. Ratings are held in the current tab. **Local suggestions** ranks unrated titles using shared language, release period and popularity. The bundled metadata works without Flask. Posters and external details use TMDB.

To use the original Flask trainer, explicitly submit a public profile. Its profile lookup, training and group endpoints must be running and generated predictions must be served under `assets/predictions`. A local rating is independent of a public upload.

From `Javascript Angular Website`, run `node --test tests/preferences.test.mjs` with Node 22.18+ to check the real catalogue, vote handling and recommendation rules.

The content below is an example project proposal / requirements document. Replace the text below the lines marked "__TODO__" with details specific to your project. Remove the "TODO" lines.


# VinylClub

## Overview


Finding music you actually love through algorithms can feel impersonal, while keeping track of your thoughts on albums across notes apps or social media is fragmented. VinylClub brings intentionality back to music listening by making it easy to save and revisit music reviews.

VinylClub is a personal music-review journal. Users can search Spotify's catalog for albums and tracks, then save a rating and written review. The profile page is the home page and shows saved reviews in reverse chronological order. Users can search their reviews by title, artist, or review text without reloading the page. The current scope does not include user accounts or Spotify login.


## Data Model


The application will store MusicItems and Reviews:

* MusicItems represent Spotify albums or tracks and store their Spotify ID, type, title, artist, artwork, and release year.
* Reviews reference a MusicItem and store a rating, written review, and timestamps.
* Multiple reviews can refer to the same MusicItem.

An Example MusicItem:

```javascript
{
  spotifyId: "4lhGZqPxM610W4A61eRsh9",
  itemType: "album",
  title: "Currents",
  artist: "Tame Impala",
  coverUrl: "https://i.scdn.co/image/ab67616d0000b2739e1cfc756886ac782e363d79",
  releaseYear: "2015"
}
```

An Example Review:

```javascript
{
  musicItem: // a reference to a MusicItem document,
  rating: 5,
  reviewText: "A seamless transition into psych-pop. The production and basslines are pristine.",
  createdAt: "2026-10-26T22:45:00.000Z",
  updatedAt: "2026-10-26T22:45:00.000Z"
}
```


## [Link to Commented First Draft Schema](models/db.mjs)


## Wireframes


/profile - home page showing saved reviews, with search and an add-review link

![list](documentation/profile.png)

/reviews/new - page for finding a Spotify album or track and adding a review

![list](documentation/review.png)

## Site map

![list](documentation/sitemap.png)

Here's a [complex example from wikipedia](https://upload.wikimedia.org/wikipedia/commons/2/20/Sitemap_google.jpg), but you can create one without the screenshots, drop shadows, etc. ... just names of pages and where they flow to.

## User Stories or Use Cases

([user stories](http://en.wikipedia.org/wiki/User_story#Format) and / or [use cases](https://www.mongodb.com/download-center?jmp=docs&_ga=1.475526318318318.1489282706#previous))

1. as a user, I can search the Spotify catalog for an album or track and save a rating and written review
2. as a user, I can view saved reviews on the profile page in reverse chronological order
3. as a user, I can search saved reviews by title, artist, or review text without reloading the profile page

## Research Topics


- (6 points) Frontend framework: React
  * React renders the profile/review pages and handles the Spotify search, review submission, and AJAX review search in [src/main.jsx](src/main.jsx). Express remains the API and MongoDB server.
- (3 points) External API integration: Spotify Web API
  * The Express backend uses Spotify's Web API to search albums and tracks and retrieve their metadata and artwork in [app.mjs](app.mjs). The project does not include Spotify user authentication or private listening-history features.
- (2 points) CSS framework: Tailwind CSS
  * Tailwind utility classes style the React interface in [src/main.jsx](src/main.jsx), with Vite integration configured in [vite.config.js](vite.config.js).

11 points total out of 10 required points

## [Link to Initial Main Project File](app.mjs)

(___TODO__: create a skeleton Express application with a package.json, app.js, views folder, etc. ... and link to your initial app.js_)

## Annotations / References Used


1. [Spotify Web API Documentation](https://developer.spotify.com/documentation/web-api)
2. [Tailwind CSS Documentation](https://tailwindcss.com/docs/installation/using-vite)
3. [Mongoose Documentation](https://mongoosejs.com/docs/guide.html)

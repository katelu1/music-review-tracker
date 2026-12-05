import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MusicItem, Review } from './models/db.mjs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const DIST_DIRECTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');

app.use(cors());
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false }));

let spotifyToken;
let spotifyTokenExpiresAt = 0;

// Returns a cached Spotify access token or requests a fresh client-credentials token.
async function getSpotifyToken() {
  if (spotifyToken && Date.now() < spotifyTokenExpiresAt) {
    return spotifyToken;
  }

  if (!process.env.SPOTIFY_CLIENT_ID || !process.env.SPOTIFY_CLIENT_SECRET) {
    throw new Error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in .env to search Spotify.');
  }

  const credentials = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const tokenData = await response.json();

  if (!response.ok) {
    throw new Error(`Spotify token request failed (${response.status}).`);
  }

  spotifyToken = tokenData.access_token;
  spotifyTokenExpiresAt = Date.now() + tokenData.expires_in * 1000;
  return spotifyToken;
}

// Sends an authenticated request to a Spotify Web API endpoint and returns its JSON data.
async function spotifyRequest(path) {
  const token = await getSpotifyToken();
  const response = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Spotify request failed (${response.status}).`);
  }

  return data;
}

// Redirect from the root URL to the reviews feed.
app.get('/', (req, res) => {
  res.redirect('/reviews/feed');
});

// Normalizes a Spotify track or album into the MusicItem schema format.
function formatSpotifyItem(item, type) {
  const isTrack = type === 'track';
  return {
    spotifyId: item.id,
    itemType: isTrack ? 'song' : 'album',
    title: item.name,
    artist: item.artists.map((artist) => artist.name).join(', '),
    coverUrl: isTrack ? item.album.images[0]?.url ?? '' : item.images[0]?.url ?? '',
    releaseYear: (isTrack ? item.album.release_date : item.release_date)?.slice(0, 4) ?? ''
  };
}

// Searches Spotify for albums or tracks and returns normalized item results.
app.get('/api/spotify/search', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const type = req.query.type === 'album' ? 'album' : 'track';
  let results = [];

  if (query) {
    const data = await spotifyRequest(
      `search?q=${encodeURIComponent(query)}&type=${type}&limit=10`
    );
    const items = data[`${type}s`].items;
    results = items.map((item) => formatSpotifyItem(item, type));
  }

  res.json({ results });
});

// Loads one Spotify track or album by ID for review selection or submission.
app.get('/api/spotify/items/:type/:spotifyId', async (req, res) => {
  const { type, spotifyId } = req.params;
  if (!['track', 'album'].includes(type)) {
    return res.status(400).json({ error: 'Choose a song or album.' });
  }

  const item = await spotifyRequest(`${type}s/${encodeURIComponent(spotifyId)}`);
  res.json({ item: formatSpotifyItem(item, type) });
});

// Validates and saves a review, creating or updating its referenced MusicItem.
app.post('/api/reviews', async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const { itemType, spotifyId } = body;
  const rating = Number(body.rating);
  const reviewText = typeof body.reviewText === 'string'
    ? body.reviewText.trim()
    : '';

  if (
    !['album', 'song'].includes(itemType)
    || typeof spotifyId !== 'string'
    || !spotifyId.trim()
    || spotifyId.length > 128
    || !Number.isInteger(rating * 2)
    || rating < 0.5
    || rating > 5
    || !reviewText
    || reviewText.length > 1000
  ) {
    return res.status(400).json({
      error: 'Provide a valid album or song, a rating from 0.5 to 5 stars in half-star increments, and review text up to 1000 characters.'
    });
  }

  const spotifyItem = await spotifyRequest(
    `${itemType === 'song' ? 'tracks' : 'albums'}/${encodeURIComponent(spotifyId.trim())}`
  );
  const musicItemData = {
    spotifyId: spotifyItem.id,
    itemType,
    title: spotifyItem.name,
    artist: spotifyItem.artists.map((artist) => artist.name).join(', '),
    coverUrl: itemType === 'song'
      ? spotifyItem.album.images[0]?.url ?? ''
      : spotifyItem.images[0]?.url ?? '',
    releaseYear: (itemType === 'song'
      ? spotifyItem.album.release_date
      : spotifyItem.release_date)?.slice(0, 4) ?? ''
  };
  const musicItem = await MusicItem.findOneAndUpdate(
    { spotifyId: musicItemData.spotifyId, itemType },
    { $set: musicItemData },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  await Review.create({
    musicItem: musicItem._id,
    rating,
    reviewText
  });

  res.status(201).json({ message: 'Review saved.' });
});

app.delete('/api/reviews/:reviewId', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.reviewId)) {
    return res.status(400).json({ error: 'Provide a valid review ID.' });
  }

  const review = await Review.findByIdAndDelete(req.params.reviewId);
  if (!review) {
    return res.status(404).json({ error: 'Review not found.' });
  }

  res.json({ message: 'Review deleted.' });
});

// Escapes regex metacharacters so review searches treat user text literally.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Finds newest-first reviews, optionally matching music metadata or review text.
async function findReviews(query = '') {
  const search = query.trim();
  const pipeline = [
    {
      $lookup: {
        from: MusicItem.collection.name,
        localField: 'musicItem',
        foreignField: '_id',
        as: 'musicItem'
      }
    },
    { $unwind: '$musicItem' }
  ];

  if (search) {
    const searchRegex = new RegExp(escapeRegExp(search), 'i');
    pipeline.push({
      $match: {
        $or: [
          { 'musicItem.title': searchRegex },
          { 'musicItem.artist': searchRegex },
          { reviewText: searchRegex }
        ]
      }
    });
  }

  pipeline.push({ $sort: { createdAt: -1 } });
  return Review.aggregate(pipeline);
}

app.get('/profile', async (req, res) => {
  res.sendFile(path.join(DIST_DIRECTORY, 'index.html'));
});

app.get('/reviews/feed', (req, res) => {
  res.sendFile(path.join(DIST_DIRECTORY, 'index.html'));
});

// Returns reviews matching the search query
app.get('/api/profile/reviews/search', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q : '';
  const reviews = await findReviews(query);
  res.json({ reviews });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/reviews/new', (req, res) => {
  res.sendFile(path.join(DIST_DIRECTORY, 'index.html'));
});

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be set in the environment or .env file.');
}

await mongoose.connect(process.env.MONGODB_URI);
console.log('Connected to MongoDB');

app.use(express.static(DIST_DIRECTORY, { index: false }));

// Serves the React app for other frontend paths while leaving API and asset URLs alone.
app.get(/^\/(?!api(?:\/|$)|assets(?:\/|$)).*/, (req, res) => {
  res.sendFile(path.join(DIST_DIRECTORY, 'index.html'));
});

// Logs server errors and responds with a safe message for API and page requests.
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'The request could not be completed. Please try again.' });
  }
  return res.status(500).send('Something went wrong. Please try again.');
});

// Starts the Express server after database connection and migration complete.
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
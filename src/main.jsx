import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GENRES } from './genres.js';
import './style.css';

const PROFILE_FAVORITES_KEY = 'vinylclub.profileFavorites';

function createEmptyProfileFavorites() {
  return {
    displayName: 'Jane Doe',
    genres: [],
    albums: Array(4).fill(null),
    songs: Array(4).fill(null)
  };
}

function readProfileFavorites() {
  const saved = window.localStorage.getItem(PROFILE_FAVORITES_KEY);
  if (!saved) return createEmptyProfileFavorites();

  const parsed = JSON.parse(saved);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Saved profile favorites have an invalid format.');
  }

  return {
    displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim()
      ? parsed.displayName.trim()
      : 'Jane Doe',
    genres: Array.isArray(parsed.genres)
      ? parsed.genres.filter((genre) => GENRES.includes(genre))
      : [],
    albums: Array.isArray(parsed.albums)
      ? [...parsed.albums.slice(0, 4), ...Array(4).fill(null)].slice(0, 4)
      : Array(4).fill(null),
    songs: Array.isArray(parsed.songs)
      ? [...parsed.songs.slice(0, 4), ...Array(4).fill(null)].slice(0, 4)
      : Array(4).fill(null)
  };
}

function useProfileFavorites() {
  const [favorites, setFavorites] = useState(createEmptyProfileFavorites);
  const [storageError, setStorageError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setFavorites(readProfileFavorites());
    } catch (error) {
      console.error('Could not load saved profile favorites.', error);
      setStorageError('Saved favorites could not be loaded from this browser.');
    } finally {
      setLoaded(true);
    }
  }, []);

  function saveFavorites(nextFavorites) {
    try {
      window.localStorage.setItem(PROFILE_FAVORITES_KEY, JSON.stringify(nextFavorites));
      setFavorites(nextFavorites);
      setStorageError('');
      return true;
    } catch (error) {
      console.error('Could not save profile favorites.', error);
      setStorageError('Favorites could not be saved in this browser.');
      return false;
    }
  }

  return { favorites, setFavorites, saveFavorites, storageError, loaded };
}

// Fetches an API response, validates its status and content type, and returns JSON.
async function requestJson(url, options) {
  const response = await fetch(url, options);
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : {};

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  if (!isJson) {
    throw new Error('The server returned an invalid response. Please try again.');
  }

  return data;
}

// Renders the app's navigation links to the reviews, review form, and profile pages.
function Navigation() {
  return (
    <nav className="flex items-center justify-end gap-6 border-b border-slate-200 bg-white px-4 py-4 sm:px-8">
      <a className="text-slate-800 hover:underline" href="/reviews/new">Write a review</a>
      <a className="text-slate-800 hover:underline" href="/reviews/feed">My Reviews</a>
      <a className="text-slate-800 hover:underline" href="/profile">My Profile</a>
    </nav>
  );
}

function StarRating({ rating, onChange }) {
  const [hoveredRating, setHoveredRating] = useState(0);
  const previewRating = hoveredRating || rating;

  function handleKeyDown(event, value) {
    let nextRating;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      nextRating = Math.min(5, value + 0.5);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      nextRating = Math.max(0.5, value - 0.5);
    } else if (event.key === 'Home') {
      nextRating = 0.5;
    } else if (event.key === 'End') {
      nextRating = 5;
    } else {
      return;
    }

    event.preventDefault();
    onChange(nextRating);
    event.currentTarget.parentElement
      .querySelector(`[data-value="${nextRating}"]`)
      .focus();
  }

  return (
    <div className="star-rating" role="radiogroup" aria-label="Rating" aria-required="true">
      {Array.from({ length: 5 }, (_, index) => {
        return [0.5, 1].map((step) => {
          const value = index + step;
          const isSelected = rating === value;
          const isActive = value <= previewRating;
          return (
            <button
              aria-checked={isSelected}
              aria-label={`${value} stars`}
              className={`star-half ${step === 0.5 ? 'star-half-left' : 'star-half-right'}${isActive ? ' active' : ''}`}
              data-value={value}
              key={value}
              onBlur={() => setHoveredRating(0)}
              onClick={() => onChange(value)}
              onFocus={() => setHoveredRating(value)}
              onKeyDown={(event) => handleKeyDown(event, value)}
              onMouseEnter={() => setHoveredRating(value)}
              onMouseLeave={() => setHoveredRating(0)}
              role="radio"
              tabIndex={isSelected || (!rating && value === 0.5) ? 0 : -1}
              type="button"
            >
              <span className="star-glyph" aria-hidden="true">★</span>
            </button>
          );
        });
      })}
    </div>
  );
}

// Displays one review and the details of its associated music item.
function ReviewCard({ review, onDelete }) {
  const item = review.musicItem;
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function handleDelete() {
    if (!window.confirm(`Delete your review of "${item.title}"? This cannot be undone.`)) {
      return;
    }

    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete(review._id);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className="review-card flex gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <button
        className="review-delete-button"
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        aria-label={`Delete review of ${item.title}`}
      >
        {deleting ? 'Deleting…' : 'Delete'}
      </button>
      {item.coverUrl && (
        <img
          className="h-18 w-18 shrink-0 rounded object-cover sm:h-24 sm:w-24"
          src={item.coverUrl}
          alt={`Cover art for ${item.title}`}
        />
      )}
      <div>
        <h2 className="mb-1 text-lg font-semibold">{item.title}</h2>
        <p className="text-sm text-slate-600">
          {item.itemType}
          {item.artist && ` by ${item.artist}`}
          {item.releaseYear && `, ${item.releaseYear}`}
        </p>
        <div className="my-2 flex items-center gap-2">
          <span className="star-rating-display" role="img" aria-label={`${review.rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                style={{ '--star-fill': `${Math.max(0, Math.min(1, review.rating - index)) * 100}%` }}
              >
                ★
              </span>
            ))}
          </span>
          <span className="text-sm text-slate-600">{review.rating} / 5</span>
        </div>
        <p className="leading-relaxed">{review.reviewText}</p>
        {review.createdAt && (
          <p className="mt-2 text-sm text-slate-600">
            Posted {new Date(review.createdAt).toLocaleDateString()}
          </p>
        )}
        {deleteError && <p className="mt-2 text-sm text-red-700" role="alert">{deleteError}</p>}
      </div>
    </article>
  );
}

// Renders the reviews feed and handles its asynchronous text search.
function ReviewsFeedPage() {
  const initialQuery = new URLSearchParams(window.location.search).get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Loads matching reviews from the Express API and updates loading/error state.
  async function loadReviews(search) {
    setLoading(true);
    setError('');
    try {
      const data = await requestJson(
        `/api/profile/reviews/search?q=${encodeURIComponent(search)}`
      );
      setReviews(data.reviews);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  // Loads the initial feed, including any query already present in the URL.
  useEffect(() => {
    loadReviews(initialQuery);
  }, []);

  // Submits the AJAX feed search and keeps the URL synchronized with the query.
  async function handleSearch(event) {
    event.preventDefault();
    const search = query.trim();
    setStatus('Searching your reviews…');
    await loadReviews(search);
    setStatus('');
    window.history.replaceState(
      null,
      '',
      search ? `/reviews/feed?q=${encodeURIComponent(search)}` : '/reviews/feed'
    );
  }

  async function deleteReview(reviewId) {
    await requestJson(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE'
    });
    setReviews((currentReviews) => currentReviews.filter((review) => review._id !== reviewId));
  }

  return (
    <>
      <Navigation />
      <main className="mx-auto my-8 w-[min(100%-2rem,60rem)]">
        <h1 className="mb-6 text-2xl font-bold">My Reviews</h1>
        <form className="mx-auto mb-8 flex w-full max-w-xl gap-2" onSubmit={handleSearch} role="search">
          <label className="sr-only" htmlFor="reviews-query">Search your reviews</label>
          <input
            className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-3 py-2"
            id="reviews-query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search reviews, artists, or albums"
          />
          <button
            className="rounded bg-indigo-950 px-4 py-2 text-white hover:bg-indigo-900 disabled:opacity-60"
            type="submit"
            disabled={loading}
          >
            Search
          </button>
        </form>

        <p className="mb-3 text-sm text-slate-600" aria-live="polite">{status || error}</p>
        <section id="reviews" className="grid gap-4" aria-label="Your reviews">
          {loading && <p className="text-slate-600">Loading reviews…</p>}
          {!loading && !error && reviews.length === 0 && (
            <p className="text-slate-600">
              {query ? 'No matching reviews found.' : 'No reviews yet. Add your first review to get started.'}
            </p>
          )}
          {!loading && reviews.map((review) => (
            <ReviewCard key={review._id} review={review} onDelete={deleteReview} />
          ))}
        </section>

        <div className="my-8 flex justify-center">
          <a className="rounded bg-indigo-950 px-5 py-3 text-white hover:bg-indigo-900" href="/reviews/new">
            Add Review
          </a>
        </div>
      </main>
    </>
  );
}

function FavoriteGenresPicker({ selectedGenres, onToggle }) {
  return (
    <details className="group relative">
      <summary className="w-fit cursor-pointer list-none rounded border border-slate-300 bg-white px-3 py-2 text-base hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">
        Select favorite genres
        {selectedGenres.length > 0 && ` (${selectedGenres.length} selected)`}
        <span aria-hidden="true" className="ml-2">▾</span>
      </summary>
      <fieldset className="absolute left-0 z-10 mt-1 max-h-64 w-64 overflow-y-auto rounded border border-slate-300 bg-white p-3 shadow-lg">
        <legend className="sr-only">Choose your favorite genres</legend>
        {GENRES.map((genre) => (
          <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-slate-50" key={genre}>
            <input
              checked={selectedGenres.includes(genre)}
              onChange={() => onToggle(genre)}
              type="checkbox"
              value={genre}
            />
            {genre}
          </label>
        ))}
      </fieldset>
    </details>
  );
}

function FavoriteItemsGrid({ items, itemType }) {
  const title = itemType === 'album' ? 'Top 4 Albums' : 'Top 4 Songs';
  const headingId = `${itemType}-favorites-heading`;

  return (
    <section className="mt-8" aria-labelledby={headingId}>
      <h2 className="mb-3 text-2xl font-semibold" id={headingId}>{title}</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item, index) => (
          <article className="min-w-0" key={`${itemType}-${index}`}>
            <div
              className="favorite-cover"
              tabIndex={item?.spotifyId ? 0 : undefined}
              aria-label={item?.spotifyId ? `Preview ${item.title} on Spotify` : undefined}
            >
              {item?.coverUrl
                ? <img className="aspect-square w-full rounded border-2 border-slate-400 object-cover" src={item.coverUrl} alt={`Cover art for ${item.title}`} />
                : (
                  <div
                    className="flex aspect-square items-center justify-center rounded border-2 border-slate-400 bg-white p-2 text-center text-sm text-slate-600"
                    aria-label={item ? `${title.slice(0, -1)} ${index + 1} has no cover art` : `${itemType === 'album' ? 'Album' : 'Song'} ${index + 1} placeholder`}
                  >
                    {item ? 'No cover art' : `${itemType === 'album' ? 'Album' : 'Song'} ${index + 1}`}
                  </div>
                )}
              {item?.spotifyId && (
                <iframe
                  className="favorite-cover-player"
                  title={`Spotify player for ${item.title}`}
                  src={`https://open.spotify.com/embed/${itemType === 'song' ? 'track' : 'album'}/${encodeURIComponent(item.spotifyId)}`}
                  width="100%"
                  height="152"
                  loading="lazy"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>
            <div className="mt-2">
              <p className="truncate font-medium">{item?.title || 'Not selected'}</p>
              {item?.artist && <p className="truncate text-sm text-slate-600">{item.artist}</p>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function SpotifyFavoritePicker({ itemType, favorites, onChange }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [slotIndex, setSlotIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const label = itemType === 'album' ? 'album' : 'song';

  async function handleSearch(event) {
    event.preventDefault();
    const search = query.trim();
    if (!search) {
      setStatus(`Enter a ${label} or artist to search Spotify.`);
      return;
    }

    setBusy(true);
    setStatus('Searching Spotify…');
    try {
      const type = itemType === 'song' ? 'track' : 'album';
      const data = await requestJson(
        `/api/spotify/search?q=${encodeURIComponent(search)}&type=${type}`
      );
      setResults(data.results);
      setStatus(
        data.results.length
          ? `${data.results.length} result${data.results.length === 1 ? '' : 's'} found.`
          : `No ${label}s found. Try another search.`
      );
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  function chooseItem(item) {
    onChange(slotIndex, item);
    setResults([]);
    setQuery('');
    setStatus(`Added ${item.title} to ${label} slot ${slotIndex + 1}.`);
    const nextEmptySlot = favorites.findIndex((favorite, index) => index !== slotIndex && !favorite);
    if (nextEmptySlot >= 0) setSlotIndex(nextEmptySlot);
  }

  function clearSlot() {
    onChange(slotIndex, null);
    setStatus(`Cleared ${label} slot ${slotIndex + 1}.`);
  }

  const slotId = `${itemType}-favorite-slot`;
  const queryId = `${itemType}-favorite-query`;

  return (
    <section className="mt-8" aria-labelledby={`${itemType}-favorite-picker-heading`}>
      <h2 className="mb-3 text-xl font-semibold" id={`${itemType}-favorite-picker-heading`}>
        Top 4 {itemType === 'album' ? 'Albums' : 'Songs'}
      </h2>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {favorites.map((item, index) => (
          <div className="flex min-w-0 items-center gap-3 rounded border border-slate-200 bg-white p-3" key={`${itemType}-slot-${index}`}>
            {item?.coverUrl
              ? <img className="h-14 w-14 shrink-0 rounded object-cover" src={item.coverUrl} alt="" />
              : <div className="h-14 w-14 shrink-0 rounded border border-slate-300 bg-slate-50" aria-hidden="true" />}
            <div className="min-w-0">
              <p className="text-sm font-semibold">Slot {index + 1}</p>
              <p className="truncate text-sm">{item?.title || 'Empty'}</p>
              {item?.artist && <p className="truncate text-xs text-slate-600">{item.artist}</p>}
            </div>
          </div>
        ))}
      </div>
      <label className="mb-2 block" htmlFor={slotId}>Choose a slot to edit</label>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <select
          className="rounded border border-slate-300 bg-white px-3 py-2"
          id={slotId}
          value={slotIndex}
          onChange={(event) => setSlotIndex(Number(event.target.value))}
        >
          {favorites.map((_, index) => (
            <option value={index} key={index}>Slot {index + 1}</option>
          ))}
        </select>
        {favorites[slotIndex] && (
          <button className="rounded border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50" type="button" onClick={clearSlot}>
            Clear slot
          </button>
        )}
      </div>
      <form className="mb-3 flex flex-wrap gap-2" onSubmit={handleSearch} role="search">
        <label className="sr-only" htmlFor={queryId}>Search Spotify for {label}s</label>
        <input
          className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-3 py-2"
          id={queryId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search Spotify for ${label}s or artists`}
        />
        <button className="rounded bg-indigo-950 px-4 py-2 text-white hover:bg-indigo-900 disabled:opacity-60" type="submit" disabled={busy}>
          {busy ? 'Searching…' : 'Search Spotify'}
        </button>
      </form>
      <p className="mb-3 text-sm text-slate-600" aria-live="polite">{status}</p>
      {results.length > 0 && (
        <ul className="grid gap-2" aria-label={`Spotify ${label} search results`}>
          {results.map((item) => (
            <li key={`${item.itemType}-${item.spotifyId}`}>
              <button
                className="flex w-full items-center gap-3 rounded border border-slate-200 bg-white p-3 text-left hover:bg-slate-50"
                type="button"
                onClick={() => chooseItem(item)}
              >
                {item.coverUrl && <img className="h-14 w-14 shrink-0 rounded object-cover" src={item.coverUrl} alt="" />}
                <span className="min-w-0">
                  <strong className="block truncate">{item.title}</strong>
                  <span className="mt-1 block truncate text-sm text-slate-600">
                    {item.artist}{item.releaseYear && `, ${item.releaseYear}`}
                  </span>
                </span>
                <span className="ml-auto shrink-0 text-sm text-indigo-950">Select slot {slotIndex + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Renders the profile and displays saved favorites from this browser.
function ProfilePage() {
  const { favorites, storageError } = useProfileFavorites();

  return (
    <>
      <Navigation />
      <main className="mx-auto my-8 w-[min(100%-2rem,60rem)]">
        <section className="flex items-start justify-between gap-4" aria-label="Profile information">
          <div className="flex min-w-0 items-center gap-5">
            <div className="h-32 w-32 shrink-0 rounded-full border-2 border-slate-800 bg-white" aria-label="Profile avatar" />
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold">{favorites.displayName}</h1>
              <p className="mt-1 text-xl text-slate-700">@user123</p>
              <p className="mt-3 text-slate-700">
                <strong>Genres:</strong> {favorites.genres.length ? favorites.genres.join(', ') : 'None selected'}
              </p>
            </div>
          </div>
          <a className="shrink-0 rounded border border-slate-300 bg-white px-4 py-2 text-slate-800 hover:bg-slate-50" href="/profile/edit">
            Edit Profile
          </a>
        </section>
        {storageError && <p className="mt-4 text-sm text-red-700" role="alert">{storageError}</p>}
        <FavoriteItemsGrid items={favorites.albums} itemType="album" />
        <FavoriteItemsGrid items={favorites.songs} itemType="song" />
      </main>
    </>
  );
}

// Lets users choose genres and top albums/songs from Spotify search.
function EditProfilePage() {
  const { favorites, setFavorites, saveFavorites, storageError, loaded } = useProfileFavorites();
  const [formError, setFormError] = useState('');

  function toggleGenre(genre) {
    setFavorites((current) => ({
      ...current,
      genres: current.genres.includes(genre)
        ? current.genres.filter((selected) => selected !== genre)
        : [...current.genres, genre]
    }));
  }

  function updateFavorite(itemType, index, item) {
    setFavorites((current) => ({
      ...current,
      [itemType]: current[itemType].map((favorite, slot) => (slot === index ? item : favorite))
    }));
  }

  function handleSave() {
    const displayName = favorites.displayName.trim();
    if (!displayName) {
      setFormError('Enter a display name before saving.');
      return;
    }

    if (saveFavorites({ ...favorites, displayName })) {
      window.location.assign('/profile');
    }
  }

  return (
    <>
      <Navigation />
      <main className="mx-auto my-8 w-[min(100%-2rem,60rem)]">
        <h1 className="mb-2 text-3xl font-semibold">Edit Profile</h1>
        <p className="mb-6 text-slate-600">Update your display name and choose favorite genres, albums, and songs for your profile.</p>
        {storageError && <p className="mb-4 text-sm text-red-700" role="alert">{storageError}</p>}
        <fieldset className="mb-6 rounded border border-slate-200 bg-white p-4" disabled={!loaded}>
          <legend className="px-2 text-xl font-semibold">Display Name</legend>
          <label className="block" htmlFor="profile-display-name">Name shown on your profile</label>
          <input
            className="mt-2 w-full max-w-md rounded border border-slate-300 bg-white px-3 py-2"
            id="profile-display-name"
            type="text"
            value={favorites.displayName}
            maxLength="60"
            required
            onChange={(event) => {
              setFavorites((current) => ({ ...current, displayName: event.target.value }));
              setFormError('');
            }}
          />
        </fieldset>
        <fieldset className="rounded border border-slate-200 bg-white p-4" disabled={!loaded}>
          <legend className="px-2 text-xl font-semibold">Favorite Genres</legend>
          <FavoriteGenresPicker selectedGenres={favorites.genres} onToggle={toggleGenre} />
          {favorites.genres.length > 0 && (
            <p className="mt-3 text-sm text-slate-700" aria-live="polite">
              {favorites.genres.join(', ')}
            </p>
          )}
        </fieldset>
        <fieldset className="mt-6 rounded border border-slate-200 p-4" disabled={!loaded}>
          <legend className="px-2 text-xl font-semibold">Favorite Albums</legend>
          <SpotifyFavoritePicker
            itemType="album"
            favorites={favorites.albums}
            onChange={(index, item) => updateFavorite('albums', index, item)}
          />
        </fieldset>
        <fieldset className="mt-6 rounded border border-slate-200 p-4" disabled={!loaded}>
          <legend className="px-2 text-xl font-semibold">Favorite Songs</legend>
          <SpotifyFavoritePicker
            itemType="song"
            favorites={favorites.songs}
            onChange={(index, item) => updateFavorite('songs', index, item)}
          />
        </fieldset>
        {(storageError || formError) && (
          <p className="mt-4 text-sm text-red-700" role="alert">{formError || storageError}</p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <a className="rounded border border-slate-300 bg-white px-4 py-2" href="/profile">Cancel</a>
          <button
            className="rounded bg-indigo-950 px-4 py-2 text-white hover:bg-indigo-900 disabled:opacity-60"
            type="button"
            onClick={handleSave}
            disabled={!loaded}
          >
            Save Favorites
          </button>
        </div>
      </main>
    </>
  );
}

// Renders Spotify search and review-submission controls for a selected music item.
function ReviewPage() {
  const params = new URLSearchParams(window.location.search);
  const initialType = params.get('type') === 'album' ? 'album' : 'track';
  const spotifyId = params.get('spotifyId');
  const [itemType, setItemType] = useState(initialType === 'track' ? 'song' : 'album');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  // Restores a previously selected Spotify item when its ID is present in the URL.
  useEffect(() => {
    if (!spotifyId || !['track', 'album'].includes(initialType)) return;

    requestJson(`/api/spotify/items/${initialType}/${encodeURIComponent(spotifyId)}`)
      // Displays the selected item when the API request succeeds.
      .then(({ item }) => setSelectedItem(item))
      // Shows a readable message if the selected item cannot be restored.
      .catch((error) => setStatus(error.message));
  }, []);

  // Requests matching Spotify catalog entries for the chosen query and type.
  async function handleSearch(event) {
    event.preventDefault();
    setBusy(true);
    setStatus('Searching Spotify…');
    try {
      const data = await requestJson(
        `/api/spotify/search?q=${encodeURIComponent(query.trim())}&type=${itemType === 'song' ? 'track' : 'album'}`
      );
      setResults(data.results);
      setStatus(`${data.results.length} result${data.results.length === 1 ? '' : 's'} found.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  // Selects a catalog result and records it in the URL for reloadable selection.
  function chooseItem(item) {
    setSelectedItem(item);
    setResults([]);
    setRating(0);
    setReviewText('');
    setStatus('');
    const type = item.itemType === 'song' ? 'track' : 'album';
    window.history.pushState(
      null,
      '',
      `/reviews/new?type=${type}&spotifyId=${encodeURIComponent(item.spotifyId)}`
    );
  }

  // Submits the rating and review text to Express, then returns to the feed.
  async function handleReviewSubmit(event) {
    event.preventDefault();
    if (!selectedItem) return;
    if (!rating) {
      setStatus('Choose a star rating before posting.');
      return;
    }

    setBusy(true);
    setStatus('Saving your review…');
    try {
      await requestJson('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: selectedItem.itemType,
          spotifyId: selectedItem.spotifyId,
          rating: Number(rating),
          reviewText
        })
      });
      window.location.assign('/reviews/feed');
    } catch (error) {
      setStatus(error.message);
      setBusy(false);
    }
  }

  return (
    <>
      <Navigation />
      <main className="mx-auto my-8 w-[min(100%-2rem,60rem)]">
        <h1 className="mb-6 text-2xl font-bold">Log a Review</h1>
        <form className="mb-6 grid items-center gap-3 sm:grid-cols-[auto_minmax(12rem,1fr)_auto_auto]" onSubmit={handleSearch}>
          <label htmlFor="catalog-query">Search Spotify Catalog:</label>
          <input
            className="rounded border border-slate-300 bg-white px-3 py-2"
            id="catalog-query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            required
          />
          <select
            className="rounded border border-slate-300 bg-white px-3 py-2"
            value={itemType}
            onChange={(event) => setItemType(event.target.value)}
            aria-label="Search for"
          >
            <option value="song">Songs</option>
            <option value="album">Albums</option>
          </select>
          <button className="rounded bg-indigo-950 px-4 py-2 text-white hover:bg-indigo-900 disabled:opacity-60" type="submit" disabled={busy}>
            Search
          </button>
        </form>

        <p className="mb-4 text-sm text-slate-600" aria-live="polite">{status}</p>
        {results.length > 0 && (
          <section aria-labelledby="results-heading">
            <h2 className="mb-3 text-xl font-semibold" id="results-heading">Select Item</h2>
            <ul className="mb-8 grid gap-2">
              {results.map((item) => (
                <li key={`${item.itemType}-${item.spotifyId}`}>
                  <button
                    className="flex w-full items-center gap-3 rounded border border-slate-200 bg-white p-3 text-left hover:bg-slate-50"
                    type="button"
                    onClick={() => chooseItem(item)}
                  >
                    {item.coverUrl && <img className="h-14 w-14 rounded object-cover" src={item.coverUrl} alt="" />}
                    <span>
                      <strong>{item.title}</strong>
                      <span className="mt-1 block text-sm text-slate-600">
                        {item.artist}{item.releaseYear && `, ${item.releaseYear}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {selectedItem && (
          <section className="max-w-2xl" aria-labelledby="review-heading">
            <h2 className="mb-4 text-xl font-semibold" id="review-heading">Your Review</h2>
            <div className="mb-4 flex items-center gap-4">
              {selectedItem.coverUrl && <img className="h-24 w-24 rounded object-cover" src={selectedItem.coverUrl} alt="" />}
              <p><strong>{selectedItem.title}</strong><br />{selectedItem.artist}</p>
            </div>
            <form className="grid gap-3" onSubmit={handleReviewSubmit}>
              <span className="font-medium">Rating (required)</span>
              <StarRating
                rating={rating}
                onChange={(value) => {
                  setRating(value);
                  setStatus('');
                }}
              />
              <p className="text-sm text-slate-600" aria-live="polite">
                Rating: {rating}/5
              </p>
              <label htmlFor="review-text">Thoughts</label>
              <textarea
                className="rounded border border-slate-300 bg-white px-3 py-2"
                id="review-text"
                rows="5"
                maxLength="1000"
                placeholder="Enter review here"
                required
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
              />
              <div className="flex justify-end gap-3">
                <button className="rounded bg-indigo-950 px-4 py-2 text-white hover:bg-indigo-900 disabled:opacity-60" type="submit" disabled={busy}>
                  Post
                </button>
                <a className="rounded border border-slate-300 bg-white px-4 py-2" href="/reviews/feed">Cancel</a>
              </div>
            </form>
          </section>
        )}
      </main>
    </>
  );
}

// Chooses which React page to render based on the current browser path.
function App() {
  switch (window.location.pathname) {
    case '/reviews/new':
      return <ReviewPage />;
    case '/profile/edit':
      return <EditProfilePage />;
    case '/profile':
      return <ProfilePage />;
    case '/reviews/feed':
    default:
      return <ReviewsFeedPage />;
  }
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);

if (import.meta.hot) {
  import.meta.hot.dispose(() => root.unmount());
}

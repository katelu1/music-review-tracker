import mongoose from 'mongoose';

const musicItemSchema = new mongoose.Schema({
  spotifyId: { type: String, required: true },
  itemType: { type: String, enum: ['album', 'song'], required: true },
  title: { type: String, required: true, trim: true },
  artist: { type: String, default: '' },
  coverUrl: { type: String, default: '' },
  releaseYear: { type: String, default: '' }
}, { timestamps: true });

musicItemSchema.index({ spotifyId: 1, itemType: 1 }, { unique: true });

const reviewSchema = new mongoose.Schema({
  musicItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MusicItem', required: true },
  rating: {
    type: Number,
    min: 0.5,
    max: 5,
    required: true,
    validate: {
      validator: (rating) => Number.isInteger(rating * 2),
      message: 'Rating must use half-star increments.'
    }
  },
  reviewText: { type: String, required: true, trim: true, maxlength: 1000 }
}, { timestamps: true });

export const MusicItem = mongoose.model('MusicItem', musicItemSchema);
export const Review = mongoose.model('Review', reviewSchema);
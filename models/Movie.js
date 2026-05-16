const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Movie title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Description is required']
  },
  posterUrl: {
    type: String,
    required: [true, 'Poster URL is required']
  },
  bannerUrl: String,
  genre: {
    type: [String],
    required: [true, 'Genre is required']
  },
  language: {
    type: String,
    default: 'Telugu'
  },
  duration: {
    type: Number, // in minutes
    required: [true, 'Duration is required']
  },
  rating: {
    type: Number,
    min: 0,
    max: 10,
    default: 0
  },
  releaseDate: {
    type: Date,
    required: [true, 'Release date is required']
  },
  cast: [String],
  director: String,
  trailer: String,
  isNowShowing: {
    type: Boolean,
    default: true
  },
  isComingSoon: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Movie', movieSchema);

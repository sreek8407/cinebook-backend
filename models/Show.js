const mongoose = require('mongoose');

const showSchema = new mongoose.Schema({
  movie: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Movie',
    required: true
  },
  theater: {
    name: { type: String, required: true },
    address: String,
    city: { type: String, default: 'Vizag' }
  },
  showDate: {
    type: Date,
    required: true
  },
  showTime: {
    type: String, // "10:00 AM", "2:30 PM"
    required: true
  },
  format: {
    type: String,
    enum: ['2D', '3D', 'IMAX', '4DX'],
    default: '2D'
  },
  language: {
    type: String,
    default: 'Telugu'
  },
  ticketPrice: {
    type: Number,
    required: true
  },
  totalSeats: {
    type: Number,
    default: 120
  },
  bookedSeats: {
    type: [String], // ['A1', 'A2', 'B5']
    default: []
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Virtual: available seats count
showSchema.virtual('availableSeats').get(function () {
  return this.totalSeats - this.bookedSeats.length;
});

showSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Show', showSchema);

const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  show: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Show',
    required: true
  },
  seats: {
    type: [String],  // ['A1', 'A2', 'B5']
    required: true,
    validate: {
      validator: (v) => v.length > 0,
      message: 'At least one seat must be selected'
    }
  },
  totalAmount: {
    type: Number,
    required: true
  },
  convenienceFee: {
    type: Number,
    default: 0
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  razorpayOrderId: String,
  razorpayPaymentId: String,
  razorpaySignature: String,
  bookingId: {
    type: String,
    unique: true
  },
  qrCode: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Auto-generate booking ID like "CBK-2026-XXXXXX"
bookingSchema.pre('save', function (next) {
  if (!this.bookingId) {
    const year = new Date().getFullYear();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.bookingId = `CBK-${year}-${random}`;
  }
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);

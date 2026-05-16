const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Booking = require('../models/Booking');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// @POST /api/payment/create-order — Create Razorpay order
router.post('/create-order', protect, async (req, res) => {
  try {
    const { bookingId } = req.body;

    const booking = await Booking.findById(bookingId);
    if (!booking)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    if (booking.user.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Not authorized' });

    if (booking.paymentStatus === 'paid')
      return res.status(400).json({ success: false, message: 'Already paid' });

    // Create Razorpay order
    const order = await razorpay.orders.create({
      amount: Math.round(booking.totalAmount * 100), // in paise
      currency: 'INR',
      receipt: booking.bookingId,
      notes: {
        bookingId: booking._id.toString(),
        userId: req.user._id.toString()
      }
    });

    // Save Razorpay order ID to booking
    booking.razorpayOrderId = order.id;
    await booking.save();

    res.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency
      },
      key: process.env.RAZORPAY_KEY_ID,
      booking: {
        id: booking._id,
        bookingId: booking.bookingId,
        totalAmount: booking.totalAmount
      },
      user: {
        name:  req.user.name,
        email: req.user.email,
        phone: req.user.phone || ''
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/payment/verify — Verify Razorpay payment signature
router.post('/verify', protect, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;

    // Verify signature using HMAC SHA256
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature. Payment failed.' });
    }

    // Update booking as paid
    const booking = await Booking.findById(bookingId)
      .populate({ path: 'show', populate: { path: 'movie', select: 'title posterUrl' } });

    if (!booking)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    booking.paymentStatus      = 'paid';
    booking.razorpayPaymentId  = razorpay_payment_id;
    booking.razorpaySignature  = razorpay_signature;
    await booking.save();

    res.json({
      success: true,
      message: '🎉 Payment successful! Your tickets are confirmed.',
      booking: {
        bookingId: booking.bookingId,
        seats:     booking.seats,
        movie:     booking.show?.movie?.title,
        totalAmount: booking.totalAmount,
        paymentId: razorpay_payment_id
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/payment/failed — Handle failed payment, release seats
router.post('/failed', protect, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId);

    if (booking && booking.paymentStatus === 'pending') {
      const Show = require('../models/Show');
      const show = await Show.findById(booking.show);
      if (show) {
        show.bookedSeats = show.bookedSeats.filter(s => !booking.seats.includes(s));
        await show.save();
      }
      booking.paymentStatus = 'failed';
      await booking.save();
    }

    res.json({ success: true, message: 'Payment failed. Seats released.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

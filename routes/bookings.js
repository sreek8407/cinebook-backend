const express = require('express');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Show = require('../models/Show');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @GET /api/bookings/my — Get logged-in user's bookings
router.get('/my', protect, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate({
        path: 'show',
        populate: { path: 'movie', select: 'title posterUrl genre language duration' }
      })
      .sort({ createdAt: -1 });

    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/bookings/:id — Get single booking
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate({
        path: 'show',
        populate: { path: 'movie', select: 'title posterUrl genre language duration' }
      })
      .populate('user', 'name email phone');

    if (!booking)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    // Only owner or admin can view
    if (booking.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin')
      return res.status(403).json({ success: false, message: 'Not authorized' });

    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/bookings/initiate — Step 1: Lock seats & create pending booking
router.post('/initiate', protect, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { showId, seats } = req.body;

    if (!showId || !seats || seats.length === 0)
      return res.status(400).json({ success: false, message: 'Show ID and seats are required' });

    // Lock show inside transaction
    const show = await Show.findById(showId).session(session);
    if (!show)
      return res.status(404).json({ success: false, message: 'Show not found' });

    // Check if any seat is already booked
    const alreadyBooked = seats.filter(seat => show.bookedSeats.includes(seat));
    if (alreadyBooked.length > 0) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Seats already booked: ${alreadyBooked.join(', ')}`
      });
    }

    // Calculate amount
    const premiumRows = ['D', 'E', 'F'];
    let totalAmount = 0;
    seats.forEach(seat => {
      const row = seat[0];
      const price = premiumRows.includes(row)
        ? Math.round(show.ticketPrice * 1.3)
        : show.ticketPrice;
      totalAmount += price;
    });

    const convenienceFee = Math.round(totalAmount * 0.03); // 3% convenience fee
    const grandTotal = totalAmount + convenienceFee;

    // Create pending booking
    const [booking] = await Booking.create([{
      user: req.user._id,
      show: showId,
      seats,
      totalAmount: grandTotal,
      convenienceFee,
      paymentStatus: 'pending'
    }], { session });

    // Temporarily lock seats (mark as booked optimistically)
    show.bookedSeats.push(...seats);
    await show.save({ session });

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Seats locked. Proceed to payment.',
      booking: {
        id: booking._id,
        bookingId: booking.bookingId,
        seats,
        totalAmount: grandTotal,
        convenienceFee
      }
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    session.endSession();
  }
});

// @POST /api/bookings/:id/cancel — Cancel a pending booking & release seats
router.post('/:id/cancel', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    if (booking.user.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Not authorized' });

    if (booking.paymentStatus === 'paid')
      return res.status(400).json({ success: false, message: 'Paid bookings cannot be cancelled here. Contact support.' });

    // Release seats
    const show = await Show.findById(booking.show);
    if (show) {
      show.bookedSeats = show.bookedSeats.filter(s => !booking.seats.includes(s));
      await show.save();
    }

    booking.paymentStatus = 'failed';
    await booking.save();

    res.json({ success: true, message: 'Booking cancelled and seats released.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

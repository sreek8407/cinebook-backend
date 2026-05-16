const express = require('express');
const Show = require('../models/Show');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// @GET /api/shows?movieId=&date=&city=
router.get('/', async (req, res) => {
  try {
    const { movieId, date, city } = req.query;
    const filter = { isActive: true };

    if (movieId) filter.movie = movieId;
    if (city)    filter['theater.city'] = { $regex: city, $options: 'i' };

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.showDate = { $gte: start, $lte: end };
    }

    const shows = await Show.find(filter)
      .populate('movie', 'title posterUrl duration language rating genre')
      .sort({ showDate: 1, showTime: 1 });

    res.json({ success: true, count: shows.length, shows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @GET /api/shows/:id — Get show + seat layout
router.get('/:id', async (req, res) => {
  try {
    const show = await Show.findById(req.params.id).populate('movie');
    if (!show)
      return res.status(404).json({ success: false, message: 'Show not found' });

    // Build seat layout (rows A–J, 12 seats each = 120 total)
    const rows = ['A','B','C','D','E','F','G','H','I','J'];
    const seatsPerRow = 12;
    const seatLayout = rows.map(row => ({
      row,
      seats: Array.from({ length: seatsPerRow }, (_, i) => {
        const seatId = `${row}${i + 1}`;
        return {
          id: seatId,
          isBooked: show.bookedSeats.includes(seatId),
          // Premium rows D-F cost more
          type: ['D','E','F'].includes(row) ? 'premium' : 'standard',
          price: ['D','E','F'].includes(row)
            ? Math.round(show.ticketPrice * 1.3)
            : show.ticketPrice
        };
      })
    }));

    res.json({ success: true, show, seatLayout });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @POST /api/shows — Admin: create show
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const show = await Show.create(req.body);
    res.status(201).json({ success: true, show });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @PUT /api/shows/:id — Admin: update show
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const show = await Show.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true
    });
    if (!show)
      return res.status(404).json({ success: false, message: 'Show not found' });
    res.json({ success: true, show });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @DELETE /api/shows/:id — Admin: delete show
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await Show.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Show deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

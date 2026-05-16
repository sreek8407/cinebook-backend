require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']); // Force Google and Cloudflare DNS
const mongoose = require('mongoose');
const Movie = require('./models/Movie');
const Show = require('./models/Show');
const User = require('./models/User');

const MONGODB_URI = process.env.MONGODB_URI;

const movies = [
  {
    title: 'Pushpa 2: The Rule',
    description: 'Pushpa Raj continues his battle against the sandalwood smuggling syndicate with greater intensity.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/d/d5/Pushpa_2_The_Rule_poster.jpg',
    genre: ['Action', 'Drama'],
    language: 'Telugu',
    duration: 190,
    rating: 8.5,
    releaseDate: new Date('2024-12-05'),
    director: 'Sukumar',
    cast: ['Allu Arjun', 'Rashmika Mandanna', 'Fahadh Faasil'],
    isNowShowing: true
  },
  {
    title: 'Kalki 2898 AD',
    description: 'A futuristic mythological epic set in the year 2898 AD.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/6/6c/Kalki_2898-AD_film_poster.jpg',
    genre: ['Sci-Fi', 'Action', 'Mythology'],
    language: 'Telugu',
    duration: 181,
    rating: 7.9,
    releaseDate: new Date('2024-06-27'),
    director: 'Nag Ashwin',
    cast: ['Prabhas', 'Deepika Padukone', 'Amitabh Bachchan', 'Kamal Haasan'],
    isNowShowing: true
  },
  {
    title: 'Devara: Part 1',
    description: 'A fearless man rules the seas, battling evil forces with raw power and courage.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/2/2a/Devara_-_Part_1_Poster.jpg',
    genre: ['Action', 'Drama'],
    language: 'Telugu',
    duration: 175,
    rating: 7.6,
    releaseDate: new Date('2024-09-27'),
    director: 'Koratala Siva',
    cast: ['Jr NTR', 'Janhvi Kapoor', 'Saif Ali Khan'],
    isNowShowing: true
  },
  {
    title: 'Guntur Kaaram',
    description: 'A story about family relationships and emotional conflicts in Guntur.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/9/9f/Guntur_Kaaram_poster.jpg',
    genre: ['Action', 'Drama'],
    language: 'Telugu',
    duration: 169,
    rating: 7.2,
    releaseDate: new Date('2024-01-12'),
    director: 'Trivikram Srinivas',
    cast: ['Mahesh Babu', 'Sreeleela', 'Jayasudha'],
    isNowShowing: true
  },
  {
    title: 'Game Changer',
    description: 'An IAS officer fights against corrupt politicians in a high-stakes battle.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/b/b3/Game_Changer_film_poster.jpg',
    genre: ['Action', 'Political Thriller'],
    language: 'Telugu',
    duration: 173,
    rating: 6.5,
    releaseDate: new Date('2025-01-10'),
    director: 'Shankar',
    cast: ['Ram Charan', 'Kiara Advani', 'S. J. Suryah'],
    isNowShowing: true
  },
  {
    title: 'Sankranthiki Vasthunnam',
    description: 'A thrilling entertainer about a CBI officer investigating a mysterious case.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/en/f/fb/Sankranthiki_Vasthunnam_poster.jpg',
    genre: ['Action', 'Thriller', 'Comedy'],
    language: 'Telugu',
    duration: 166,
    rating: 8.1,
    releaseDate: new Date('2025-01-14'),
    director: 'Anil Ravipudi',
    cast: ['Venkatesh', 'Aishwarya Rajesh', 'Meenakshi Chaudhary'],
    isNowShowing: true
  }
];

const theaters = [
  { name: 'PVR Cinemas - CMR Mall',    address: 'CMR Central, Visakhapatnam', city: 'Vizag' },
  { name: 'INOX - Bheemunipatnam',     address: 'Beach Road, Bheemunipatnam', city: 'Vizag' },
  { name: 'Miraj Cinemas - MVP Colony',address: 'MVP Colony, Visakhapatnam',  city: 'Vizag' },
  { name: 'SPI Sathyam - Hyderabad',   address: 'Punjagutta, Hyderabad',      city: 'Hyderabad' },
  { name: 'AMB Cinemas - Hyderabad',   address: 'Gachibowli, Hyderabad',      city: 'Hyderabad' }
];

const showTimes = ['10:00 AM', '1:30 PM', '4:45 PM', '8:00 PM'];
const formats   = ['2D', '3D', 'IMAX'];

const generateShows = (movieId, days = 7) => {
  const shows = [];
  for (let d = 0; d < days; d++) {
    const showDate = new Date();
    showDate.setDate(showDate.getDate() + d);

    theaters.forEach(theater => {
      // Each theater gets 2 random showtimes per day
      const times = showTimes.slice(0, 2 + (d % 2));
      times.forEach((time, i) => {
        shows.push({
          movie: movieId,
          theater,
          showDate,
          showTime: time,
          format: formats[i % formats.length],
          language: 'Telugu',
          ticketPrice: theater.name.includes('IMAX') ? 450 : theater.name.includes('PVR') ? 350 : 280,
          totalSeats: 120,
          bookedSeats: [],
          isActive: true
        });
      });
    });
  }
  return shows;
};

const seed = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await Promise.all([
      Movie.deleteMany({}),
      Show.deleteMany({}),
    ]);
    console.log('🗑️  Cleared existing movies and shows');

    // Insert movies
    const insertedMovies = await Movie.insertMany(movies);
    console.log(`🎬 Inserted ${insertedMovies.length} movies`);

    // Insert shows for each movie
    let totalShows = 0;
    for (const movie of insertedMovies) {
      const shows = generateShows(movie._id, 5);
      await Show.insertMany(shows);
      totalShows += shows.length;
    }
    console.log(`🎟️  Inserted ${totalShows} shows`);

    // Create admin user
    const adminExists = await User.findOne({ email: 'admin@cinebook.com' });
    if (!adminExists) {
      await User.create({
        name: 'CineBook Admin',
        email: 'admin@cinebook.com',
        password: 'Admin@123',
        role: 'admin',
        city: 'Vizag'
      });
      console.log('👤 Admin user created: admin@cinebook.com / Admin@123');
    }

    console.log('\n✅ Database seeded successfully!');
    console.log('🚀 You can now start the server with: npm run dev');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed error:', err.message);
    process.exit(1);
  }
};

seed();

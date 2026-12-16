const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const errorHandlerMiddleware = require('./middlewares/errorHandlerMiddleware');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Route di sistema / health
app.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

// Route di autenticazione (US-01, US-02)
app.use('/api/auth', authRoutes);

// Route di gestione utente e profilo (US-03)
app.use('/api/user', userRoutes);

// Error handler globale uniforme
app.use(errorHandlerMiddleware);

module.exports = app;

'use strict';
require('dotenv').config();

const express   = require('express');
const path      = require('path');
const rateLimit = require('express-rate-limit');

const app  = express();
const PORT = process.env.PORT || 3456;

// ---- Middleware ----
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ---- Rate Limiting ----
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,                    // 5 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please try again later.' },
});

// ---- Validation ----
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(body) {
  const errors = [];
  const { name, email, message } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2)
    errors.push('Name must be at least 2 characters.');
  if (!email || !EMAIL_RE.test((email || '').trim()))
    errors.push('A valid email address is required.');
  if (!message || typeof message !== 'string' || message.trim().length < 10)
    errors.push('Message must be at least 10 characters.');

  return errors;
}

// ---- API Route ----
app.post('/api/contact', contactLimiter, async (req, res) => {
  const errors = validate(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  // Email sending not configured locally — log submission and return success
  const { name, email, message } = req.body;
  const company = (req.body.company || '').trim();
  console.log('[Contact Form]', { name, email, company, message });
  return res.json({ success: true });
});

// ---- Static Files (after API routes) ----
app.use(express.static(path.join(__dirname)));

// ---- SPA Fallback ----
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ---- Start ----
app.listen(PORT, () => {
  console.log(`J&J Designs server running at http://localhost:${PORT}`);
});

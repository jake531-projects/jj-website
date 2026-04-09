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

  const { name, email, message } = req.body;
  const company = (req.body.company || '').trim();

  console.log('[Contact Form]', { name, email, company, message });

  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('[Error] Supabase credentials are not set in .env');
    // We still return success to the user so the form completes, or you can return an error
    return res.json({ success: true, warning: 'Database credentials missing' });
  }

  try {
    // IMPORTANT: Make sure you have a 'contacts' table created in your Supabase project. 
    // If your table name is different, change the URL below (e.g. /rest/v1/your_table_name).
    // The table should have columns: name, email, company, message
    const response = await fetch(`${SUPABASE_URL}/rest/v1/contact_submissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        name,
        email,
        company,
        message
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Supabase Error]', response.status, errorText);
      return res.status(500).json({ success: false, error: 'Failed to save submission.' });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('[Fetch Error]', error);
    return res.status(500).json({ success: false, error: 'Database connection failed.' });
  }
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

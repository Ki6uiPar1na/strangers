const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { optionalSession } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const Ban = require('../models/Ban');
const logger = require('../utils/logger');

const router = express.Router();

// Set in .env only (never committed, never sent to the browser).
const VERIFY_URL = process.env.STUDENT_VERIFY_URL;
const FAIL_MSG = 'Verification failed. Please check your details and try again.';

const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification attempts, please try again later' },
});

const verifySchema = z.object({
  roll: z.string().trim().regex(/^\d{4,12}$/, 'Invalid input'),
  reg: z.string().trim().regex(/^\d{3,12}$/, 'Invalid input'),
});

// Normalise Bangladeshi mobile numbers to 11 digits starting with 0.
function normalizePhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('880')) d = d.slice(3);
  if (d.length === 10) d = '0' + d;
  return d;
}

function maskPhone(d) {
  return d.slice(0, 3) + '•'.repeat(Math.max(d.length - 5, 0)) + d.slice(-2);
}

// Pending phone checks live only in memory: the real number never goes to the browser,
// is never written to the database or logs, and expires quickly.
const pending = new Map(); // session id -> { phone, expires, attempts }
const PENDING_TTL_MS = 10 * 60 * 1000;
const MAX_PHONE_ATTEMPTS = 3;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of pending) if (v.expires < now) pending.delete(k);
}, 60 * 1000).unref();

// Returns the student's normalised phone number if roll and registration match, else null.
async function lookupStudent(roll, reg) {
  if (!VERIFY_URL) throw new Error('verification not configured');
  const form = new URLSearchParams({ action: 'search_by_both', roll_number: roll, reg_number: reg });
  const res = await fetch(VERIFY_URL, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Upstream status ' + res.status);
  const data = await res.json();
  if (data?.status !== 'success' || !data.student) return null;
  return normalizePhone(data.student.mobile_no);
}

const phoneSchema = z.object({
  phone: z.string().trim().regex(/^\+?\d{10,14}$/, 'Invalid input'),
});

router.post('/api/verify/student', optionalSession, verifyLimiter, validate(verifySchema), async (req, res) => {
  try {
    const { roll, reg } = req.body;
    let phone;
    try {
      phone = await lookupStudent(roll, reg);
    } catch (err) {
      logger.warn('Verification backend error');
      return res.status(503).json({ error: 'Verification is unavailable right now. Please try again later.' });
    }
    if (phone === null) {
      return res.status(403).json({ error: FAIL_MSG });
    }
    if (phone.length !== 11) {
      return res.status(403).json({ error: FAIL_MSG });
    }
    const rollBan = await Ban.findOne({
      roll,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean();
    if (rollBan) {
      return res.status(403).json({ error: 'This account cannot use the service.' });
    }
    pending.set(String(req.session._id), { roll, reg, phone, expires: Date.now() + PENDING_TTL_MS, attempts: 0 });
    res.json({ step: 'phone', maskedPhone: maskPhone(phone) });
  } catch (err) {
    logger.error('Verify error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/verify/phone', optionalSession, verifyLimiter, validate(phoneSchema), async (req, res) => {
  try {
    const key = String(req.session._id);
    const p = pending.get(key);
    if (!p || p.expires < Date.now()) {
      pending.delete(key);
      return res.status(410).json({ error: 'Session expired. Please start again.', code: 'RESTART' });
    }
    p.attempts += 1;
    if (normalizePhone(req.body.phone) !== p.phone) {
      if (p.attempts >= MAX_PHONE_ATTEMPTS) {
        pending.delete(key);
        return res.status(403).json({ error: 'Too many attempts. Please start again.', code: 'RESTART' });
      }
      return res.status(403).json({ error: FAIL_MSG });
    }
    pending.delete(key);
    req.session.verified = true;
    req.session.roll = p.roll;
    req.session.reg = p.reg;
    await req.session.save();
    res.json({ verified: true });
  } catch (err) {
    logger.error('Phone verify error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

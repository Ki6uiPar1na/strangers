const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const logger = require('../utils/logger');

// Which other websites may call the API from a browser: only FRONTEND_URL (plus localhost while
// developing). Same-origin requests (the normal case) are not affected by this.
function allowedOrigins() {
  const list = [];
  if (process.env.FRONTEND_URL) list.push(process.env.FRONTEND_URL.replace(/\/$/, ''));
  if (process.env.NODE_ENV !== 'production') list.push('http://localhost:5173', 'http://localhost:3001', 'http://localhost');
  return list;
}
function corsOrigin(origin, cb) {
  if (!origin) return cb(null, true); // same-origin / non-browser
  cb(null, allowedOrigins().includes(origin.replace(/\/$/, '')));
}

// Stops NoSQL operator injection: removes keys like "$ne" / "a.b" from request input,
// so { "sessionId": { "$ne": null } } can never reach a database query.
function stripOperators(v, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 8) return v;
  for (const k of Object.keys(v)) {
    if (k.startsWith('$') || k.includes('.')) delete v[k];
    else stripOperators(v[k], depth + 1);
  }
  return v;
}
function sanitizeInput(req, res, next) {
  stripOperators(req.body);
  stripOperators(req.query);
  stripOperators(req.params);
  next();
}

function configureSecurity(app) {
  app.use(helmet());

  app.use(cors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-session-id', 'x-device-id', 'x-device-model'],
  }));

  app.use(compression());

  if (process.env.NODE_ENV === 'production' && process.env.STRICT_ORIGIN) {
    const frontendUrl = process.env.FRONTEND_URL;
    app.use((req, res, next) => {
      const origin = req.headers.origin;
      if (origin && origin !== frontendUrl) {
        logger.warn('Origin blocked:', origin);
        return res.status(403).json({ error: 'Origin not allowed' });
      }
      next();
    });
  }

  logger.info('Security middleware configured');
}

module.exports = { configureSecurity, sanitizeInput, corsOrigin, stripOperators };

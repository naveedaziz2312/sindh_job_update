import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  authenticateAdmin,
  claimInitialAdmin,
  getAdminBootstrapStatus,
  requireAdmin,
  type AuthenticatedRequest,
} from './server/auth';
import { runAutomationScan, startDailyAutomationScheduler } from './server/automation';
import {
  checkAndMarkExpiredJobs,
  db,
  exportDatabaseBackup,
  getAdminStats,
  getPublishingHistory,
  getSiteSettings,
  initDatabase,
  mapAdvertisement,
  mapAuditLog,
  mapAutomationLog,
  mapDepartment,
  mapDistrict,
  mapExamResult,
  mapJobSource,
  mapRowToJob,
  mapUserReport,
  recordTrafficEvent,
  updateSiteSetting,
  writeAuditLog,
} from './server/db';
import { checkGeminiApiConnection, extractJobFromAdvertisement } from './server/gemini';
import {
  mergeDepartmentSuggestions,
  normalizeSearchQuery,
  type DepartmentSuggestion,
  type JobSuggestion,
} from './src/shared/searchSuggestions';
import {
  computeDuplicateScore,
  detectFraudSignals,
  getKarachiTodayIso,
  NOT_ANNOUNCED,
  sanitizeJobField,
  slugifyJobTitle,
  validateSafeHttpUrl,
} from './src/shared/verificationRules';
import type { Job } from './src/shared/types';

initDatabase();
checkAndMarkExpiredJobs('boot-sweep');
startDailyAutomationScheduler();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
});

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Sindh Jobs Portal',
    timezone: 'Asia/Karachi',
    date: getKarachiTodayIso(),
  });
});

// SEO: Robots & Dynamic Sitemap
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const jobs = db
    .prepare(
      "SELECT slug, updated_at FROM jobs WHERE is_published = 1 AND verification_status IN ('Verified Official Source', 'Expired') ORDER BY id DESC"
    )
    .all() as { slug: string; updated_at: string }[];

  const staticPaths = ['/', '/jobs', '/government-jobs', '/private-jobs', '/departments', '/results', '/about', '/contact', '/privacy', '/terms', '/disclaimer'];
  const urls = [
    ...staticPaths.map(
      (p) => `<url><loc>${baseUrl}${p}</loc><changefreq>daily</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`
    ),
    ...jobs.map(
      (j) =>
        `<url><loc>${baseUrl}/jobs/${encodeURIComponent(j.slug)}</loc><lastmod>${j.updated_at.slice(0, 10)}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`
    ),
  ].join('');

  res
    .type('application/xml')
    .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
});

// Public Jobs API
app.get('/api/jobs', (req, res) => {
  const {
    q = '',
    district = '',
    sector = '',
    province = '',
    category = '',
    qualification = '',
    department = '',
    status = '',
    deadline = '',
    trending = '',
  } = req.query as Record<string, string>;

  const conditions: string[] = ['is_published = 1'];
  const params: unknown[] = [];

  if (status === 'expired') {
    conditions.push("verification_status = 'Expired'");
  } else if (status === 'all') {
    conditions.push("verification_status IN ('Verified Official Source', 'Expired')");
  } else {
    conditions.push("verification_status = 'Verified Official Source'");
  }

  if (q.trim()) {
    const like = `%${q.trim()}%`;
    conditions.push('(title LIKE ? OR organization LIKE ? OR department LIKE ? OR district LIKE ? OR province LIKE ? OR qualification LIKE ?)');
    params.push(like, like, like, like, like, like);
  }
  if (province && province !== 'All' && province !== 'All Pakistan') {
    conditions.push("(province = ? OR province = 'All Pakistan')");
    params.push(province);
  }
  if (district && district !== 'All') {
    if (['Karachi Central', 'Karachi East', 'Karachi South', 'Karachi West', 'Korangi', 'Malir', 'Keamari'].includes(district)) {
      conditions.push("(district = ? OR location LIKE ? OR district = 'Karachi' OR location LIKE '%Karachi%' OR district = 'All Sindh')");
      params.push(district, `%${district}%`);
    } else {
      conditions.push('(district = ? OR location LIKE ? OR district = ?)');
      params.push(district, `%${district}%`, 'All Sindh');
    }
  }
  if (sector && sector !== 'All') {
    conditions.push('sector = ?');
    params.push(sector);
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (department && department !== 'All') {
    conditions.push('department LIKE ?');
    params.push(`%${department}%`);
  }
  if (qualification && qualification !== 'All') {
    conditions.push('qualification LIKE ?');
    params.push(`%${qualification}%`);
  }
  if (trending === '1') {
    conditions.push('is_trending = 1');
  }

  const sql = `SELECT * FROM jobs WHERE ${conditions.join(' AND ')} ORDER BY is_trending DESC, id DESC`;
  let jobs = (db.prepare(sql).all(...params) as Record<string, unknown>[]).map(mapRowToJob);

  if (deadline === '7days' || deadline === '14days') {
    const daysMax = deadline === '7days' ? 7 : 14;
    const today = getKarachiTodayIso();
    const limitDate = new Date(Date.now() + daysMax * 86400000).toISOString().slice(0, 10);
    jobs = jobs.filter(
      (j) => j.deadline !== NOT_ANNOUNCED && j.deadline >= today && j.deadline <= limitDate
    );
  }

  res.json({ jobs, total: jobs.length });
});

app.get('/api/jobs/:slug', (req, res) => {
  const row = db
    .prepare('SELECT * FROM jobs WHERE slug = ? AND is_published = 1')
    .get(req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Job advertisement not found or not currently published.' });
    return;
  }

  db.prepare('UPDATE jobs SET views_count = views_count + 1 WHERE id = ?').run(row.id);
  recordTrafficEvent(`/jobs/${req.params.slug}`);
  const job = mapRowToJob({ ...row, views_count: Number(row.views_count) + 1 });
  res.json({ job });
});

app.get('/api/departments', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.*,
        (SELECT COUNT(*) FROM jobs j WHERE j.is_published = 1 AND j.verification_status = 'Verified Official Source' AND (j.department = d.name OR j.department LIKE '%' || d.name || '%')) as active_jobs_count
       FROM departments d ORDER BY d.id ASC`
    )
    .all() as Record<string, unknown>[];
  res.json({ departments: rows.map(mapDepartment) });
});

app.get('/api/search/suggestions', rateLimit(120, 60000), (req, res) => {
  const cleanQuery = normalizeSearchQuery(String(req.query.q || ''));
  if (!cleanQuery) {
    res.json({ query: '', jobs: [], departments: [] });
    return;
  }

  const like = `%${cleanQuery}%`;
  const jobRows = db
    .prepare(
      `SELECT id, slug, title, department, organization, district, province, deadline
       FROM jobs
       WHERE is_published = 1
         AND verification_status = 'Verified Official Source'
         AND (title LIKE ? OR department LIKE ? OR organization LIKE ?)
       ORDER BY
         CASE WHEN title LIKE ? THEN 0 ELSE 1 END,
         is_trending DESC,
         id DESC
       LIMIT 6`
    )
    .all(like, like, like, `${cleanQuery}%`) as Array<{
    id: number;
    slug: string;
    title: string;
    department: string;
    organization: string;
    district: string;
    province: string;
    deadline: string;
  }>;

  const jobs: JobSuggestion[] = jobRows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    title: String(r.title),
    department: String(r.department),
    organization: String(r.organization),
    district: String(r.district),
    province: String(r.province || 'Sindh'),
    deadline: String(r.deadline),
  }));

  const tableDeptRows = db
    .prepare(
      `SELECT d.id, d.name, d.slug, d.official_domain,
        (SELECT COUNT(*) FROM jobs j
         WHERE j.is_published = 1
           AND j.verification_status = 'Verified Official Source'
           AND (j.department = d.name OR j.department LIKE '%' || d.name || '%' OR j.organization = d.name OR j.organization LIKE '%' || d.name || '%')) as active_jobs_count
       FROM departments d
       WHERE d.name LIKE ? OR d.official_domain LIKE ?
       ORDER BY active_jobs_count DESC, d.id ASC
       LIMIT 5`
    )
    .all(like, like) as Array<{
    id: number;
    name: string;
    slug: string;
    official_domain: string;
    active_jobs_count: number;
  }>;

  const tableDepts: DepartmentSuggestion[] = tableDeptRows.map((d) => ({
    id: Number(d.id),
    name: String(d.name),
    slug: String(d.slug),
    officialDomain: String(d.official_domain),
    activeJobsCount: Number(d.active_jobs_count || 0),
  }));

  const jobDeptRows = db
    .prepare(
      `SELECT department as name, COUNT(*) as count
       FROM jobs
       WHERE is_published = 1
         AND verification_status = 'Verified Official Source'
         AND department LIKE ?
       GROUP BY department
       ORDER BY count DESC
       LIMIT 5`
    )
    .all(like) as Array<{ name: string; count: number }>;

  const departments = mergeDepartmentSuggestions(tableDepts, jobDeptRows, 5);
  res.json({ query: cleanQuery, jobs, departments });
});

app.get('/api/districts', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT dist.*,
        (SELECT COUNT(*) FROM jobs j WHERE j.is_published = 1 AND j.verification_status = 'Verified Official Source' AND (j.district = dist.name OR j.location LIKE '%' || dist.name || '%' OR j.district = 'All Sindh')) as active_jobs_count
       FROM districts dist ORDER BY dist.id ASC`
    )
    .all() as Record<string, unknown>[];
  res.json({ districts: rows.map(mapDistrict) });
});

app.get('/api/results', (_req, res) => {
  const rows = db.prepare('SELECT * FROM results ORDER BY announced_date DESC, id DESC').all() as Record<
    string,
    unknown
  >[];
  res.json({ results: rows.map(mapExamResult) });
});

app.get('/api/settings/public', (_req, res) => {
  const settings = getSiteSettings();
  const ads = (
    db.prepare('SELECT * FROM advertisements WHERE is_active = 1').all() as Record<string, unknown>[]
  ).map(mapAdvertisement);
  res.json({
    monetizationEnabled: settings.monetizationEnabled,
    adsensePublisherId: settings.monetizationEnabled ? settings.adsensePublisherId : '',
    seoTitleSuffix: settings.seoTitleSuffix,
    seoDefaultDescription: settings.seoDefaultDescription,
    contactEmail: settings.contactEmail,
    advertisements: settings.monetizationEnabled ? ads : [],
  });
});

app.post('/api/analytics/pageview', rateLimit(60, 60000), (req, res) => {
  const pagePath = typeof req.body?.path === 'string' ? req.body.path : '/';
  recordTrafficEvent(pagePath);
  res.json({ ok: true });
});

// DB-backed Saved Jobs Bookmarks
function isValidClientId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(id.trim());
}

app.get('/api/saved-jobs', (req, res) => {
  const clientId = req.query.clientId;
  if (!isValidClientId(clientId)) {
    res.json({ jobIds: [] });
    return;
  }
  const rows = db
    .prepare('SELECT job_id FROM saved_jobs WHERE client_id = ? ORDER BY created_at DESC')
    .all(clientId.trim()) as { job_id: number }[];
  res.json({ jobIds: rows.map((r) => Number(r.job_id)) });
});

app.post('/api/saved-jobs', rateLimit(60, 60000), (req, res) => {
  const { clientId, jobId } = req.body || {};
  const numericJobId = Number(jobId);
  if (!isValidClientId(clientId) || !Number.isInteger(numericJobId) || numericJobId <= 0) {
    res.status(400).json({ error: 'Valid clientId and jobId are required.' });
    return;
  }
  const exists = db.prepare('SELECT id FROM jobs WHERE id = ?').get(numericJobId);
  if (!exists) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO saved_jobs (client_id, job_id, created_at) VALUES (?, ?, ?)').run(
    clientId.trim(),
    numericJobId,
    new Date().toISOString()
  );
  res.status(201).json({ ok: true });
});

app.delete('/api/saved-jobs/:jobId', rateLimit(60, 60000), (req, res) => {
  const clientId = req.query.clientId || req.body?.clientId;
  const numericJobId = Number(req.params.jobId);
  if (!isValidClientId(clientId) || !Number.isInteger(numericJobId) || numericJobId <= 0) {
    res.status(400).json({ error: 'Valid clientId and jobId are required.' });
    return;
  }
  db.prepare('DELETE FROM saved_jobs WHERE client_id = ? AND job_id = ?').run(
    clientId.trim(),
    numericJobId
  );
  res.json({ ok: true });
});

// Report Fake Job
app.post('/api/reports', rateLimit(10, 600000), (req, res) => {
  const { jobId, jobTitle, reporterEmail, reason, details, evidenceUrl } = req.body || {};
  if (!jobTitle || typeof jobTitle !== 'string' || !reason || typeof reason !== 'string' || !details || typeof details !== 'string') {
    res.status(400).json({ error: 'Job title, reason, and details are required.' });
    return;
  }
  const cleanEvidence = typeof evidenceUrl === 'string' && evidenceUrl.trim() ? evidenceUrl.trim() : '';
  if (cleanEvidence && !validateSafeHttpUrl(cleanEvidence).valid) {
    res.status(400).json({ error: 'Evidence URL must be a valid http/https link.' });
    return;
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO user_reports (job_id, job_title, reporter_email, reason, details, evidence_url, status, admin_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', '', ?, ?)`
    )
    .run(
      jobId ? Number(jobId) : null,
      jobTitle.trim().slice(0, 200),
      typeof reporterEmail === 'string' ? reporterEmail.trim().slice(0, 120) : '',
      reason.trim().slice(0, 120),
      details.trim().slice(0, 1500),
      cleanEvidence,
      now,
      now
    );

  writeAuditLog({
    actor: reporterEmail || 'anonymous-job-seeker',
    action: 'SUBMIT_FAKE_JOB_REPORT',
    targetType: 'user_report',
    targetId: String(result.lastInsertRowid),
    newState: 'open',
    notes: `Reported "${jobTitle.trim()}": ${reason.trim()}`,
  });

  res.status(201).json({ ok: true, id: Number(result.lastInsertRowid) });
});

// Newsletter & Job Alerts
app.post('/api/newsletter', rateLimit(15, 600000), (req, res) => {
  const { email, district, category } = req.body || {};
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const cleanDistrict = typeof district === 'string' && district.trim() ? district.trim() : 'All Sindh';
  const cleanCategory = typeof category === 'string' && category.trim() ? category.trim() : 'All';
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO newsletter_subscriptions (email, district, category, is_active, created_at)
     VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(email) DO UPDATE SET district = excluded.district, category = excluded.category, is_active = 1`
  ).run(cleanEmail, cleanDistrict, cleanCategory, now);

  res.status(201).json({ ok: true, message: 'Subscribed to verified Sindh Jobs alerts.' });
});

// Contact & Feedback
app.post('/api/contact', rateLimit(10, 600000), (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !subject || !message) {
    res.status(400).json({ error: 'All contact form fields are required.' });
    return;
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  db.prepare(
    'INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(
    String(name).trim().slice(0, 100),
    email.trim().toLowerCase(),
    String(subject).trim().slice(0, 150),
    String(message).trim().slice(0, 2000),
    new Date().toISOString()
  );
  res.status(201).json({ ok: true, message: 'Thank you. Our editorial verification team received your message.' });
});

// Cron endpoint for Netlify Scheduled Functions / GitHub Actions
app.post('/api/automation/cron', async (req, res) => {
  const expectedSecret = process.env.NETLIFY_CRON_SECRET?.trim();
  const authHeader = req.headers.authorization || '';
  const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (
    !expectedSecret ||
    provided.length !== expectedSecret.length ||
    !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expectedSecret))
  ) {
    res.status(401).json({ error: 'Unauthorized cron trigger.' });
    return;
  }
  try {
    const log = await runAutomationScan('scheduled', 'external-cron-trigger');
    res.json({ ok: true, log });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ---------------- ADMIN AUTH ----------------
app.get('/api/admin/bootstrap-status', (_req, res) => {
  res.json(getAdminBootstrapStatus());
});

app.post('/api/admin/claim', rateLimit(10, 600000), (req, res) => {
  const { email, name, password } = req.body || {};
  const result = claimInitialAdmin({
    email: String(email || ''),
    name: String(name || ''),
    password: String(password || ''),
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ token: result.token, admin: result.admin });
});

app.post('/api/admin/login', rateLimit(15, 300000), (req, res) => {
  const { email, password } = req.body || {};
  const result = authenticateAdmin({
    email: typeof email === 'string' ? email : undefined,
    password: String(password || ''),
  });
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json({ token: result.token, admin: result.admin });
});

app.get('/api/admin/me', requireAdmin(), (req: AuthenticatedRequest, res) => {
  res.json({ admin: req.admin });
});

// ---------------- ADMIN DASHBOARD & WORKFLOWS ----------------
app.get('/api/admin/stats', requireAdmin(), (_req, res) => {
  res.json(getAdminStats());
});

app.get('/api/admin/jobs', requireAdmin(), (req, res) => {
  const { status = 'all' } = req.query as { status?: string };
  let rows: Record<string, unknown>[];
  if (status && status !== 'all') {
    rows = db
      .prepare('SELECT * FROM jobs WHERE verification_status = ? ORDER BY id DESC')
      .all(status) as Record<string, unknown>[];
  } else {
    rows = db.prepare('SELECT * FROM jobs ORDER BY id DESC').all() as Record<string, unknown>[];
  }
  res.json({ jobs: rows.map(mapRowToJob) });
});

app.post('/api/admin/jobs', requireAdmin(['super_admin', 'verifier', 'editor']), (req: AuthenticatedRequest, res) => {
  const body = req.body || {};
  const title = sanitizeJobField(body.title);
  const organization = sanitizeJobField(body.organization);
  if (title === NOT_ANNOUNCED || organization === NOT_ANNOUNCED) {
    res.status(400).json({ error: 'Job title and organization name are required.' });
    return;
  }

  const officialApplicationLink = sanitizeJobField(body.officialApplicationLink);
  const originalSourceLink = sanitizeJobField(body.originalSourceLink);
  if (officialApplicationLink !== NOT_ANNOUNCED && !validateSafeHttpUrl(officialApplicationLink).valid) {
    res.status(400).json({ error: 'Official application link must be a valid http/https URL.' });
    return;
  }
  if (originalSourceLink !== NOT_ANNOUNCED && !validateSafeHttpUrl(originalSourceLink).valid) {
    res.status(400).json({ error: 'Original source link must be a valid http/https URL.' });
    return;
  }

  const existingJobs = db
    .prepare('SELECT id, title, organization, deadline FROM jobs')
    .all() as Pick<Job, 'id' | 'title' | 'organization' | 'deadline'>[];
  const deadline = sanitizeJobField(body.deadline);
  const dup = computeDuplicateScore({ title, organization, deadline }, existingJobs);
  if (dup.isDuplicate && !body.allowDuplicate) {
    res.status(409).json({
      error: `Potential duplicate detected (similarity ${Math.round(dup.similarity * 100)}% with job #${dup.matchedJobId}).`,
      matchedJobId: dup.matchedJobId,
    });
    return;
  }

  const sector = sanitizeJobField(body.sector || 'Government');
  const applicationProcedure = sanitizeJobField(body.applicationProcedure);
  const fraud = detectFraudSignals({
    title,
    organization,
    sector,
    applicationProcedure,
    officialApplicationLink,
    originalSourceLink,
  });

  const requestedStatus = body.verificationStatus || 'Verification Pending';
  const isPublished = requestedStatus === 'Verified Official Source' && Boolean(body.isPublished);
  const now = new Date().toISOString();
  const slug = slugifyJobTitle(title, `${Date.now().toString().slice(-5)}`);

  const result = db
    .prepare(
      `INSERT INTO jobs (
        slug, title, department, organization, sector, province, category, location, district,
        vacancies, qualification, experience, age_limit, start_date, deadline, salary,
        application_procedure, official_advertisement, official_application_link,
        original_source_link, verification_status, last_verified_date, summary,
        fraud_risk_level, fraud_flags, missing_details, is_published, is_trending,
        views_count, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        0, ?, ?
      )`
    )
    .run(
      slug,
      title,
      sanitizeJobField(body.department || organization),
      organization,
      sector,
      sanitizeJobField(body.province || 'Sindh'),
      sanitizeJobField(body.category || 'Sindh Government'),
      sanitizeJobField(body.location || 'Sindh'),
      sanitizeJobField(body.district || 'All Sindh'),
      sanitizeJobField(body.vacancies),
      sanitizeJobField(body.qualification),
      sanitizeJobField(body.experience),
      sanitizeJobField(body.ageLimit),
      sanitizeJobField(body.startDate),
      deadline,
      sanitizeJobField(body.salary),
      applicationProcedure,
      sanitizeJobField(body.officialAdvertisement),
      officialApplicationLink,
      originalSourceLink,
      requestedStatus,
      getKarachiTodayIso(),
      sanitizeJobField(body.summary),
      fraud.riskLevel,
      JSON.stringify(fraud.flags),
      JSON.stringify(Array.isArray(body.missingDetails) ? body.missingDetails : []),
      isPublished ? 1 : 0,
      body.isTrending ? 1 : 0,
      now,
      now
    );

  const newId = Number(result.lastInsertRowid);
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'CREATE_JOB',
    targetType: 'job',
    targetId: String(newId),
    newState: `${requestedStatus} (published=${isPublished})`,
    notes: `Created job "${title}"`,
  });

  const created = db.prepare('SELECT * FROM jobs WHERE id = ?').get(newId) as Record<string, unknown>;
  res.status(201).json({ job: mapRowToJob(created) });
});

app.put('/api/admin/jobs/:id', requireAdmin(['super_admin', 'verifier', 'editor']), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }

  const body = req.body || {};
  const title = sanitizeJobField(body.title ?? String(existingRow.title));
  const organization = sanitizeJobField(body.organization ?? String(existingRow.organization));
  const officialApplicationLink = sanitizeJobField(body.officialApplicationLink ?? String(existingRow.official_application_link));
  const originalSourceLink = sanitizeJobField(body.originalSourceLink ?? String(existingRow.original_source_link));

  if (officialApplicationLink !== NOT_ANNOUNCED && !validateSafeHttpUrl(officialApplicationLink).valid) {
    res.status(400).json({ error: 'Invalid official application URL.' });
    return;
  }
  if (originalSourceLink !== NOT_ANNOUNCED && !validateSafeHttpUrl(originalSourceLink).valid) {
    res.status(400).json({ error: 'Invalid original source URL.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE jobs SET
      title = ?, department = ?, organization = ?, sector = ?, province = ?, category = ?,
      location = ?, district = ?, vacancies = ?, qualification = ?, experience = ?,
      age_limit = ?, start_date = ?, deadline = ?, salary = ?, application_procedure = ?,
      official_advertisement = ?, official_application_link = ?, original_source_link = ?,
      summary = ?, is_trending = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title,
    sanitizeJobField(body.department ?? String(existingRow.department)),
    organization,
    sanitizeJobField(body.sector ?? String(existingRow.sector)),
    sanitizeJobField(body.province ?? String(existingRow.province || 'Sindh')),
    sanitizeJobField(body.category ?? String(existingRow.category)),
    sanitizeJobField(body.location ?? String(existingRow.location)),
    sanitizeJobField(body.district ?? String(existingRow.district)),
    sanitizeJobField(body.vacancies ?? String(existingRow.vacancies)),
    sanitizeJobField(body.qualification ?? String(existingRow.qualification)),
    sanitizeJobField(body.experience ?? String(existingRow.experience)),
    sanitizeJobField(body.ageLimit ?? String(existingRow.age_limit)),
    sanitizeJobField(body.startDate ?? String(existingRow.start_date)),
    sanitizeJobField(body.deadline ?? String(existingRow.deadline)),
    sanitizeJobField(body.salary ?? String(existingRow.salary)),
    sanitizeJobField(body.applicationProcedure ?? String(existingRow.application_procedure)),
    sanitizeJobField(body.officialAdvertisement ?? String(existingRow.official_advertisement)),
    officialApplicationLink,
    originalSourceLink,
    sanitizeJobField(body.summary ?? String(existingRow.summary)),
    body.isTrending !== undefined ? (body.isTrending ? 1 : 0) : Number(existingRow.is_trending),
    now,
    id
  );

  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'UPDATE_JOB',
    targetType: 'job',
    targetId: String(id),
    notes: `Updated job fields for "${title}"`,
  });

  const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ job: mapRowToJob(updated) });
});

app.post('/api/admin/jobs/:id/verify', requireAdmin(['super_admin', 'verifier']), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }

  const { decision, notes = '', isPublished } = req.body || {};
  const validDecisions = [
    'Verified Official Source',
    'Verification Pending',
    'Suspicious – Rejected',
    'Expired',
  ];
  if (!validDecisions.includes(decision)) {
    res.status(400).json({ error: 'Invalid verification decision.' });
    return;
  }

  if (decision === 'Verified Official Source') {
    const sourceUrl = String(existingRow.original_source_link || '');
    if (!validateSafeHttpUrl(sourceUrl).valid) {
      res.status(400).json({
        error: 'Cannot verify job without a valid Original Official Source Link.',
      });
      return;
    }
  }

  const nextPublished =
    decision === 'Verified Official Source'
      ? isPublished !== undefined
        ? Boolean(isPublished)
        : true
      : decision === 'Expired'
      ? Boolean(existingRow.is_published)
      : false;

  const now = new Date().toISOString();
  const todayIso = getKarachiTodayIso();

  db.prepare(
    `UPDATE jobs SET verification_status = ?, is_published = ?, last_verified_date = ?, updated_at = ? WHERE id = ?`
  ).run(decision, nextPublished ? 1 : 0, todayIso, now, id);

  db.prepare(
    `INSERT INTO verification_records (job_id, verified_by, status, source_url, fraud_flags, notes, verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.admin?.email || 'admin',
    decision,
    String(existingRow.original_source_link || ''),
    String(existingRow.fraud_flags || '[]'),
    String(notes || ''),
    now
  );

  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'VERIFY_JOB_DECISION',
    targetType: 'job',
    targetId: String(id),
    previousState: `${existingRow.verification_status} (published=${Boolean(existingRow.is_published)})`,
    newState: `${decision} (published=${nextPublished})`,
    notes: String(notes || `Changed verification status for "${existingRow.title}"`),
  });

  const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ job: mapRowToJob(updated) });
});

app.delete('/api/admin/jobs/:id', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT title FROM jobs WHERE id = ?').get(id) as { title: string } | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'DELETE_JOB',
    targetType: 'job',
    targetId: String(id),
    previousState: existingRow.title,
    newState: 'deleted',
  });
  res.json({ ok: true });
});

// Gemini AI Job Advertisement Extractor (Text, Urdu/English, PDF, Image)
app.post(
  '/api/admin/ai/extract',
  requireAdmin(),
  rateLimit(20, 600000),
  upload.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const sourceUrl = typeof req.body?.sourceUrl === 'string' ? req.body.sourceUrl : '';
      let fileBase64: string | undefined;
      let mimeType: string | undefined;

      if (req.file) {
        const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
        if (!allowed.includes(req.file.mimetype)) {
          res.status(400).json({ error: 'Only PDF, PNG, JPG, or WEBP advertisements are supported.' });
          return;
        }
        fileBase64 = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype;
      }

      const extracted = await extractJobFromAdvertisement({
        text,
        fileBase64,
        mimeType,
        sourceUrl,
      });

      const existingJobs = db
        .prepare('SELECT id, title, organization, deadline FROM jobs')
        .all() as Pick<Job, 'id' | 'title' | 'organization' | 'deadline'>[];
      const duplicateCheck = computeDuplicateScore(extracted, existingJobs);

      res.json({ extracted, duplicateCheck });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to extract advertisement via Gemini AI.',
      });
    }
  }
);

// Gemini AI Connection Status Check
app.get('/api/admin/ai/status', requireAdmin(), async (_req, res) => {
  const liveCheck = _req.query.live === '1';
  if (!liveCheck) {
    const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.GEMINI_API_KEYS?.trim());
    const keyCount = new Set([
      ...(process.env.GEMINI_API_KEY?.trim() ? [process.env.GEMINI_API_KEY.trim()] : []),
      ...(process.env.GEMINI_API_KEYS?.split(',').map((s) => s.trim()).filter(Boolean) || []),
    ]).size;
    res.json({
      configured: hasKey,
      keyCount,
      connected: hasKey,
      model: 'gemini-4-hydrogen',
      message: hasKey
        ? `Configured (${keyCount} key${keyCount > 1 ? 's' : ''} ready). Run live ping to test API quota.`
        : 'GEMINI_API_KEY is not configured in environment secrets.',
    });
    return;
  }
  const result = await checkGeminiApiConnection();
  res.json(result);
});

app.get('/api/admin/publishing-history', requireAdmin(), (_req, res) => {
  res.json({ history: getPublishingHistory(50) });
});

// Automation Engine Controls
app.get('/api/admin/automation', requireAdmin(), (_req, res) => {
  const logs = (
    db.prepare('SELECT * FROM automation_logs ORDER BY id DESC LIMIT 25').all() as Record<string, unknown>[]
  ).map(mapAutomationLog);
  const sources = (db.prepare('SELECT * FROM job_sources ORDER BY id ASC').all() as Record<string, unknown>[]).map(
    mapJobSource
  );
  const settings = getSiteSettings();
  res.json({ logs, sources, settings });
});

app.post('/api/admin/automation/run', requireAdmin(['super_admin', 'verifier']), async (req: AuthenticatedRequest, res) => {
  const mode = req.body?.mode === 'retry' ? 'retry' : 'manual';
  try {
    const log = await runAutomationScan(mode, req.admin?.email || 'admin-manual');
    res.json({ ok: true, log });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/admin/automation/toggle', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  const enabled = Boolean(req.body?.enabled);
  updateSiteSetting('automationEnabled', enabled ? 'true' : 'false');
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'TOGGLE_AUTOMATION',
    targetType: 'site_settings',
    targetId: 'automationEnabled',
    newState: enabled ? 'ON' : 'OFF',
  });
  res.json({ ok: true, automationEnabled: enabled });
});

app.post('/api/admin/sources', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  const { name, url, category } = req.body || {};
  const check = validateSafeHttpUrl(String(url || ''));
  if (!name || !check.valid) {
    res.status(400).json({ error: 'Valid source name and http/https URL are required.' });
    return;
  }
  const result = db
    .prepare(
      'INSERT INTO job_sources (name, url, domain, category, is_enabled, last_status) VALUES (?, ?, ?, ?, 1, ?)'
    )
    .run(String(name).trim(), String(url).trim(), check.hostname, String(category || 'Sindh Government'), 'Ready');

  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'ADD_JOB_SOURCE',
    targetType: 'job_source',
    targetId: String(result.lastInsertRowid),
    newState: String(url),
  });
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/sources/:id', requireAdmin(['super_admin']), (req, res) => {
  const id = Number(req.params.id);
  const enabled = req.body?.isEnabled ? 1 : 0;
  db.prepare('UPDATE job_sources SET is_enabled = ? WHERE id = ?').run(enabled, id);
  res.json({ ok: true });
});

// User Reports & Investigation
app.get('/api/admin/reports', requireAdmin(), (_req, res) => {
  const rows = db.prepare('SELECT * FROM user_reports ORDER BY id DESC').all() as Record<string, unknown>[];
  res.json({ reports: rows.map(mapUserReport) });
});

app.patch('/api/admin/reports/:id', requireAdmin(['super_admin', 'verifier']), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { status, adminNotes = '', rejectRelatedJob = false } = req.body || {};
  const validStatuses = ['open', 'investigating', 'resolved_fake', 'dismissed'];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid report status.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM user_reports WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE user_reports SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?').run(
    status,
    String(adminNotes),
    now,
    id
  );

  if (rejectRelatedJob && existing.job_id) {
    db.prepare(
      "UPDATE jobs SET verification_status = 'Suspicious – Rejected', is_published = 0, updated_at = ? WHERE id = ?"
    ).run(now, existing.job_id);
  }

  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'UPDATE_USER_REPORT',
    targetType: 'user_report',
    targetId: String(id),
    previousState: String(existing.status),
    newState: status,
    notes: String(adminNotes),
  });

  res.json({ ok: true });
});

app.get('/api/admin/audit-logs', requireAdmin(), (_req, res) => {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all() as Record<string, unknown>[];
  res.json({ logs: rows.map(mapAuditLog) });
});

// Manage Departments, Districts, Results, Settings, Ads, Backup
app.post('/api/admin/departments', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  const { name, sector, officialDomain, description } = req.body || {};
  if (!name || !officialDomain) {
    res.status(400).json({ error: 'Department name and official domain are required.' });
    return;
  }
  const slug = slugifyJobTitle(String(name));
  db.prepare(
    'INSERT INTO departments (name, slug, sector, official_domain, description) VALUES (?, ?, ?, ?, ?)'
  ).run(
    String(name).trim(),
    slug,
    String(sector || 'Government'),
    String(officialDomain).trim(),
    String(description || '')
  );
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'ADD_DEPARTMENT',
    targetType: 'department',
    targetId: slug,
    newState: String(name),
  });
  res.status(201).json({ ok: true });
});

app.post('/api/admin/districts', requireAdmin(['super_admin']), (req, res) => {
  const { name, division } = req.body || {};
  if (!name || !division) {
    res.status(400).json({ error: 'District name and division are required.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO districts (name, division) VALUES (?, ?)').run(
    String(name).trim(),
    String(division).trim()
  );
  res.status(201).json({ ok: true });
});

app.post('/api/admin/results', requireAdmin(['super_admin', 'verifier']), (req, res) => {
  const { title, organization, category, announcedDate, officialResultLink, summary } = req.body || {};
  if (!title || !organization || !validateSafeHttpUrl(String(officialResultLink || '')).valid) {
    res.status(400).json({ error: 'Title, organization, and a valid official result link are required.' });
    return;
  }
  db.prepare(
    `INSERT INTO results (title, organization, category, announced_date, official_result_link, summary, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, 'Verified Official Source')`
  ).run(
    String(title).trim(),
    String(organization).trim(),
    String(category || 'SPSC'),
    String(announcedDate || getKarachiTodayIso()),
    String(officialResultLink).trim(),
    String(summary || '')
  );
  res.status(201).json({ ok: true });
});

app.get('/api/admin/settings', requireAdmin(), (_req, res) => {
  const settings = getSiteSettings();
  const ads = (db.prepare('SELECT * FROM advertisements').all() as Record<string, unknown>[]).map(
    mapAdvertisement
  );
  res.json({ settings, advertisements: ads });
});

app.put('/api/admin/settings', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  const allowedKeys = [
    'monetizationEnabled',
    'adsensePublisherId',
    'seoTitleSuffix',
    'seoDefaultDescription',
    'contactEmail',
  ];
  const body = req.body || {};
  for (const key of allowedKeys) {
    if (body[key] !== undefined) {
      updateSiteSetting(key, String(body[key]));
    }
  }
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'UPDATE_SITE_SETTINGS',
    targetType: 'site_settings',
    targetId: 'global',
  });
  res.json({ ok: true, settings: getSiteSettings() });
});

app.put('/api/admin/advertisements/:id', requireAdmin(['super_admin']), (req, res) => {
  const id = Number(req.params.id);
  const { title, sponsorName, targetUrl, copy, isActive } = req.body || {};
  if (targetUrl && !validateSafeHttpUrl(String(targetUrl)).valid) {
    res.status(400).json({ error: 'Invalid advertisement target URL.' });
    return;
  }
  db.prepare(
    'UPDATE advertisements SET title = ?, sponsor_name = ?, target_url = ?, copy = ?, is_active = ? WHERE id = ?'
  ).run(
    String(title || ''),
    String(sponsorName || ''),
    String(targetUrl || 'https://spsc.gos.pk'),
    String(copy || ''),
    isActive ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

app.get('/api/admin/backup', requireAdmin(['super_admin']), (req: AuthenticatedRequest, res) => {
  writeAuditLog({
    actor: req.admin?.email || 'admin',
    action: 'EXPORT_DATABASE_BACKUP',
    targetType: 'database',
    targetId: 'sindh_jobs.db',
  });
  res.setHeader('Content-Disposition', `attachment; filename="sindh-jobs-backup-${getKarachiTodayIso()}.json"`);
  res.json(exportDatabaseBackup());
});

// Vite / Static Serving
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[Sindh Jobs] Server listening on http://0.0.0.0:${port} (PKT cron active)`);
  });
}

startServer();

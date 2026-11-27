import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_JOB_SOURCES,
  INITIAL_RESULTS,
  INITIAL_SEED_JOBS,
  SINDH_DEPARTMENTS,
  SINDH_DISTRICTS,
} from '../src/shared/sindhData';
import type {
  AdminStats,
  Advertisement,
  AuditLog,
  AutomationLog,
  Department,
  District,
  ExamResult,
  Job,
  JobSource,
  SiteSettings,
  UserReport,
  VerificationStatus,
} from '../src/shared/types';
import { getKarachiTodayIso, isJobExpired } from '../src/shared/verificationRules';

const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || './data/sindh_jobs.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS districts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      division TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sector TEXT NOT NULL,
      official_domain TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      organization TEXT NOT NULL,
      sector TEXT NOT NULL,
      province TEXT NOT NULL DEFAULT 'Sindh',
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      district TEXT NOT NULL,
      vacancies TEXT NOT NULL,
      qualification TEXT NOT NULL,
      experience TEXT NOT NULL,
      age_limit TEXT NOT NULL,
      start_date TEXT NOT NULL,
      deadline TEXT NOT NULL,
      salary TEXT NOT NULL,
      application_procedure TEXT NOT NULL,
      official_advertisement TEXT NOT NULL,
      official_application_link TEXT NOT NULL,
      original_source_link TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      last_verified_date TEXT NOT NULL,
      summary TEXT NOT NULL,
      fraud_risk_level TEXT NOT NULL DEFAULT 'Low',
      fraud_flags TEXT NOT NULL DEFAULT '[]',
      missing_details TEXT NOT NULL DEFAULT '[]',
      is_published INTEGER NOT NULL DEFAULT 0,
      is_trending INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_jobs (
      client_id TEXT NOT NULL,
      job_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (client_id, job_id),
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS administrators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'super_admin',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      district TEXT NOT NULL DEFAULT 'All Sindh',
      preferred_category TEXT NOT NULL DEFAULT 'All',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      domain TEXT NOT NULL,
      category TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      last_checked_at TEXT,
      last_status TEXT NOT NULL DEFAULT 'Ready'
    );

    CREATE TABLE IF NOT EXISTS verification_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      verified_by TEXT NOT NULL,
      status TEXT NOT NULL,
      source_url TEXT NOT NULL,
      fraud_flags TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL,
      verified_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS automation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_type TEXT NOT NULL,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      status TEXT NOT NULL,
      sources_scanned INTEGER NOT NULL DEFAULT 0,
      candidates_found INTEGER NOT NULL DEFAULT 0,
      duplicates_skipped INTEGER NOT NULL DEFAULT 0,
      saved_pending INTEGER NOT NULL DEFAULT 0,
      expired_marked INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      details TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS user_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER,
      job_title TEXT NOT NULL,
      reporter_email TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      evidence_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      district TEXT NOT NULL DEFAULT 'All Sindh',
      category TEXT NOT NULL DEFAULT 'All',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      previous_state TEXT NOT NULL DEFAULT '',
      new_state TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      category TEXT NOT NULL,
      announced_date TEXT NOT NULL,
      official_result_link TEXT NOT NULL,
      summary TEXT NOT NULL,
      verification_status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      sponsor_name TEXT NOT NULL,
      placement TEXT NOT NULL,
      target_url TEXT NOT NULL,
      copy TEXT NOT NULL,
      is_sponsored INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS traffic_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_date TEXT NOT NULL,
      path TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 1,
      UNIQUE(event_date, path)
    );
  `);

  // Safe migration for pre-existing databases missing province column
  const jobCols = db.prepare('PRAGMA table_info(jobs)').all() as { name: string }[];
  if (!jobCols.some((c) => c.name === 'province')) {
    db.exec("ALTER TABLE jobs ADD COLUMN province TEXT NOT NULL DEFAULT 'Sindh'");
  }

  seedInitialData();
}

function seedInitialData(): void {
  const now = new Date().toISOString();

  const insertDistrict = db.prepare('INSERT OR IGNORE INTO districts (name, division) VALUES (?, ?)');
  for (const d of SINDH_DISTRICTS) {
    insertDistrict.run(d.name, d.division);
  }

  const deptCount = (db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number }).c;
  if (deptCount === 0) {
    const insertDept = db.prepare(
      'INSERT INTO departments (name, slug, sector, official_domain, description) VALUES (?, ?, ?, ?, ?)'
    );
    for (const dept of SINDH_DEPARTMENTS) {
      insertDept.run(dept.name, dept.slug, dept.sector, dept.officialDomain, dept.description);
    }
  }

  const sourceCount = (db.prepare('SELECT COUNT(*) as c FROM job_sources').get() as { c: number }).c;
  if (sourceCount === 0) {
    const insertSource = db.prepare(
      'INSERT INTO job_sources (name, url, domain, category, is_enabled, last_checked_at, last_status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const s of INITIAL_JOB_SOURCES) {
      insertSource.run(s.name, s.url, s.domain, s.category, s.isEnabled ? 1 : 0, s.lastCheckedAt, s.lastStatus);
    }
  }

  const jobsCount = (db.prepare('SELECT COUNT(*) as c FROM jobs').get() as { c: number }).c;
  if (jobsCount === 0) {
    const insertJob = db.prepare(`
      INSERT INTO jobs (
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
        ?, ?, ?
      )
    `);
    for (const job of INITIAL_SEED_JOBS) {
      insertJob.run(
        job.slug,
        job.title,
        job.department,
        job.organization,
        job.sector,
        job.province,
        job.category,
        job.location,
        job.district,
        job.vacancies,
        job.qualification,
        job.experience,
        job.ageLimit,
        job.startDate,
        job.deadline,
        job.salary,
        job.applicationProcedure,
        job.officialAdvertisement,
        job.officialApplicationLink,
        job.originalSourceLink,
        job.verificationStatus,
        job.lastVerifiedDate,
        job.summary,
        job.fraudRiskLevel,
        JSON.stringify(job.fraudFlags),
        JSON.stringify(job.missingDetails),
        job.isPublished ? 1 : 0,
        job.isTrending ? 1 : 0,
        job.viewsCount,
        now,
        now
      );
    }
  }

  const resultsCount = (db.prepare('SELECT COUNT(*) as c FROM results').get() as { c: number }).c;
  if (resultsCount === 0) {
    const insertResult = db.prepare(
      'INSERT INTO results (title, organization, category, announced_date, official_result_link, summary, verification_status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const res of INITIAL_RESULTS) {
      insertResult.run(
        res.title,
        res.organization,
        res.category,
        res.announcedDate,
        res.officialResultLink,
        res.summary,
        res.verificationStatus
      );
    }
  }

  const adsCount = (db.prepare('SELECT COUNT(*) as c FROM advertisements').get() as { c: number }).c;
  if (adsCount === 0) {
    db.prepare(
      'INSERT INTO advertisements (title, sponsor_name, placement, target_url, copy, is_sponsored, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'SPSC & STS Exam Preparation Resource Guide',
      'Sindh Jobs Education Partner (Placeholder)',
      'job_detail_bottom',
      'https://spsc.gos.pk',
      'Monetization placeholder: Enable Google AdSense or approved education sponsorships in Admin Settings once account approval is complete.',
      1,
      0
    );
  }

  const defaultSettings: Record<string, string> = {
    automationEnabled: 'true',
    automationCronTime: '04:00',
    automationTimezone: 'Asia/Karachi',
    monetizationEnabled: 'false',
    adsensePublisherId: '',
    seoTitleSuffix: 'Sindh Jobs – Pakistan Jobs Portal',
    seoDefaultDescription:
      'Verified Sindh Government, Federal, Punjab, KPK, Balochistan, SPSC, STS IBA Sukkur, Police, Education, Health, Banking, Teaching, Medical, and Private jobs.',
    contactEmail: 'editorial@sindhjobs.pk',
    lastAutomationRun: '',
  };

  const insertSetting = db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }
  db.prepare("UPDATE site_settings SET value = '04:00' WHERE key = 'automationCronTime' AND value = '09:00'").run();

  const trafficCount = (db.prepare('SELECT COUNT(*) as c FROM traffic_events').get() as { c: number }).c;
  if (trafficCount === 0) {
    const insertTraffic = db.prepare('INSERT INTO traffic_events (event_date, path, views) VALUES (?, ?, ?)');
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const iso = getKarachiTodayIso(d);
      insertTraffic.run(iso, '/', 180 + (6 - i) * 35);
    }
  }
}

export function mapRowToJob(row: Record<string, unknown>): Job {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    department: String(row.department),
    organization: String(row.organization),
    sector: row.sector as Job['sector'],
    province: (row.province as Job['province']) || 'Sindh',
    category: row.category as Job['category'],
    location: String(row.location),
    district: String(row.district),
    vacancies: String(row.vacancies),
    qualification: String(row.qualification),
    experience: String(row.experience),
    ageLimit: String(row.age_limit),
    startDate: String(row.start_date),
    deadline: String(row.deadline),
    salary: String(row.salary),
    applicationProcedure: String(row.application_procedure),
    officialAdvertisement: String(row.official_advertisement),
    officialApplicationLink: String(row.official_application_link),
    originalSourceLink: String(row.original_source_link),
    verificationStatus: row.verification_status as VerificationStatus,
    lastVerifiedDate: String(row.last_verified_date),
    summary: String(row.summary),
    fraudRiskLevel: row.fraud_risk_level as Job['fraudRiskLevel'],
    fraudFlags: safeJsonArray(row.fraud_flags),
    missingDetails: safeJsonArray(row.missing_details),
    isPublished: Boolean(row.is_published),
    isTrending: Boolean(row.is_trending),
    viewsCount: Number(row.views_count),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function safeJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function getSiteSettings(): SiteSettings {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as { key: string; value: string }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    automationEnabled: map.get('automationEnabled') !== 'false',
    automationCronTime: map.get('automationCronTime') || '04:00',
    automationTimezone: map.get('automationTimezone') || 'Asia/Karachi',
    monetizationEnabled: map.get('monetizationEnabled') === 'true',
    adsensePublisherId: map.get('adsensePublisherId') || '',
    seoTitleSuffix: map.get('seoTitleSuffix') || 'Sindh Jobs',
    seoDefaultDescription: map.get('seoDefaultDescription') || '',
    contactEmail: map.get('contactEmail') || 'editorial@sindhjobs.pk',
    lastAutomationRun: map.get('lastAutomationRun') || null,
  };
}

export function updateSiteSetting(key: string, value: string): void {
  db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    value
  );
}

export function writeAuditLog(entry: {
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  previousState?: string;
  newState?: string;
  notes?: string;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (actor, action, target_type, target_id, previous_state, new_state, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.actor,
    entry.action,
    entry.targetType,
    entry.targetId,
    entry.previousState ?? '',
    entry.newState ?? '',
    entry.notes ?? '',
    new Date().toISOString()
  );
}

export function recordTrafficEvent(reqPath: string): void {
  const date = getKarachiTodayIso();
  const cleanPath = reqPath.slice(0, 120);
  db.prepare(
    `INSERT INTO traffic_events (event_date, path, views) VALUES (?, ?, 1)
     ON CONFLICT(event_date, path) DO UPDATE SET views = views + 1`
  ).run(date, cleanPath);
}

export function checkAndMarkExpiredJobs(actor = 'system-scheduler'): number {
  const candidates = db
    .prepare("SELECT id, title, deadline, verification_status FROM jobs WHERE verification_status = 'Verified Official Source'")
    .all() as { id: number; title: string; deadline: string; verification_status: string }[];

  let expiredCount = 0;
  const now = new Date().toISOString();
  const updateStmt = db.prepare(
    "UPDATE jobs SET verification_status = 'Expired', updated_at = ? WHERE id = ?"
  );

  for (const job of candidates) {
    if (isJobExpired(job.deadline)) {
      updateStmt.run(now, job.id);
      writeAuditLog({
        actor,
        action: 'MARK_EXPIRED',
        targetType: 'job',
        targetId: String(job.id),
        previousState: job.verification_status,
        newState: 'Expired',
        notes: `Deadline ${job.deadline} passed in Asia/Karachi timezone for "${job.title}"`,
      });
      expiredCount++;
    }
  }
  return expiredCount;
}

export function getAdminStats(): AdminStats {
  const totalJobs = (db.prepare('SELECT COUNT(*) as c FROM jobs').get() as { c: number }).c;
  const verifiedJobs = (
    db.prepare("SELECT COUNT(*) as c FROM jobs WHERE verification_status = 'Verified Official Source' AND is_published = 1").get() as {
      c: number;
    }
  ).c;
  const pendingJobs = (
    db.prepare("SELECT COUNT(*) as c FROM jobs WHERE verification_status = 'Verification Pending'").get() as { c: number }
  ).c;
  const rejectedJobs = (
    db.prepare("SELECT COUNT(*) as c FROM jobs WHERE verification_status = 'Suspicious – Rejected'").get() as { c: number }
  ).c;
  const expiredJobs = (
    db.prepare("SELECT COUNT(*) as c FROM jobs WHERE verification_status = 'Expired'").get() as { c: number }
  ).c;
  const openReports = (
    db.prepare("SELECT COUNT(*) as c FROM user_reports WHERE status IN ('open', 'investigating')").get() as { c: number }
  ).c;
  const newsletterCount = (
    db.prepare('SELECT COUNT(*) as c FROM newsletter_subscriptions WHERE is_active = 1').get() as { c: number }
  ).c;
  const viewsRow = db.prepare('SELECT COALESCE(SUM(views), 0) as total FROM traffic_events').get() as { total: number };
  const dailyTraffic = db
    .prepare(
      'SELECT event_date as date, SUM(views) as views FROM traffic_events GROUP BY event_date ORDER BY event_date DESC LIMIT 14'
    )
    .all() as { date: string; views: number }[];

  const lastRunRow = db.prepare('SELECT * FROM automation_logs ORDER BY id DESC LIMIT 1').get() as
    | Record<string, unknown>
    | undefined;
  const settings = getSiteSettings();

  return {
    totalJobs,
    verifiedJobs,
    pendingJobs,
    rejectedJobs,
    expiredJobs,
    openReports,
    newsletterCount,
    totalViews: Number(viewsRow.total),
    dailyTraffic: dailyTraffic.reverse(),
    automationEnabled: settings.automationEnabled,
    lastRun: lastRunRow ? mapAutomationLog(lastRunRow) : null,
  };
}

export function mapAutomationLog(row: Record<string, unknown>): AutomationLog {
  return {
    id: Number(row.id),
    runType: row.run_type as AutomationLog['runType'],
    startedAt: String(row.started_at),
    finishedAt: row.finished_at ? String(row.finished_at) : null,
    status: row.status as AutomationLog['status'],
    sourcesScanned: Number(row.sources_scanned),
    candidatesFound: Number(row.candidates_found),
    duplicatesSkipped: Number(row.duplicates_skipped),
    savedPending: Number(row.saved_pending),
    expiredMarked: Number(row.expired_marked),
    errorMessage: row.error_message ? String(row.error_message) : null,
    details: String(row.details || ''),
  };
}

export function mapUserReport(row: Record<string, unknown>): UserReport {
  return {
    id: Number(row.id),
    jobId: row.job_id ? Number(row.job_id) : null,
    jobTitle: String(row.job_title),
    reporterEmail: String(row.reporter_email),
    reason: String(row.reason),
    details: String(row.details),
    evidenceUrl: String(row.evidence_url),
    status: row.status as UserReport['status'],
    adminNotes: String(row.admin_notes),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapAuditLog(row: Record<string, unknown>): AuditLog {
  return {
    id: Number(row.id),
    actor: String(row.actor),
    action: String(row.action),
    targetType: String(row.target_type),
    targetId: String(row.target_id),
    previousState: String(row.previous_state),
    newState: String(row.new_state),
    notes: String(row.notes),
    createdAt: String(row.created_at),
  };
}

export function mapDepartment(row: Record<string, unknown>): Department {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    sector: row.sector as Department['sector'],
    officialDomain: String(row.official_domain),
    description: String(row.description),
    activeJobsCount: row.active_jobs_count !== undefined ? Number(row.active_jobs_count) : undefined,
  };
}

export function mapDistrict(row: Record<string, unknown>): District {
  return {
    id: Number(row.id),
    name: String(row.name),
    division: String(row.division),
    activeJobsCount: row.active_jobs_count !== undefined ? Number(row.active_jobs_count) : undefined,
  };
}

export function mapJobSource(row: Record<string, unknown>): JobSource {
  return {
    id: Number(row.id),
    name: String(row.name),
    url: String(row.url),
    domain: String(row.domain),
    category: String(row.category),
    isEnabled: Boolean(row.is_enabled),
    lastCheckedAt: row.last_checked_at ? String(row.last_checked_at) : null,
    lastStatus: String(row.last_status),
  };
}

export function mapExamResult(row: Record<string, unknown>): ExamResult {
  return {
    id: Number(row.id),
    title: String(row.title),
    organization: String(row.organization),
    category: String(row.category),
    announcedDate: String(row.announced_date),
    officialResultLink: String(row.official_result_link),
    summary: String(row.summary),
    verificationStatus: row.verification_status as VerificationStatus,
  };
}

export function mapAdvertisement(row: Record<string, unknown>): Advertisement {
  return {
    id: Number(row.id),
    title: String(row.title),
    sponsorName: String(row.sponsor_name),
    placement: row.placement as Advertisement['placement'],
    targetUrl: String(row.target_url),
    copy: String(row.copy),
    isSponsored: Boolean(row.is_sponsored),
    isActive: Boolean(row.is_active),
  };
}

export function getPublishingHistory(limit = 50): Array<{
  id: number;
  jobId: number;
  jobTitle: string;
  jobSlug: string;
  verifiedBy: string;
  status: string;
  isPublished: boolean;
  sourceUrl: string;
  notes: string;
  verifiedAt: string;
}> {
  const rows = db
    .prepare(
      `SELECT vr.id, vr.job_id, j.title as job_title, j.slug as job_slug,
              vr.verified_by, vr.status, j.is_published, vr.source_url, vr.notes, vr.verified_at
       FROM verification_records vr
       LEFT JOIN jobs j ON j.id = vr.job_id
       ORDER BY vr.id DESC LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    jobId: Number(r.job_id),
    jobTitle: String(r.job_title || `Job #${r.job_id}`),
    jobSlug: String(r.job_slug || ''),
    verifiedBy: String(r.verified_by),
    status: String(r.status),
    isPublished: Boolean(r.is_published),
    sourceUrl: String(r.source_url || ''),
    notes: String(r.notes || ''),
    verifiedAt: String(r.verified_at),
  }));
}

export function exportDatabaseBackup(): Record<string, unknown> {
  return {
    exportedAt: new Date().toISOString(),
    jobs: db.prepare('SELECT * FROM jobs').all(),
    departments: db.prepare('SELECT * FROM departments').all(),
    districts: db.prepare('SELECT * FROM districts').all(),
    jobSources: db.prepare('SELECT * FROM job_sources').all(),
    verificationRecords: db.prepare('SELECT * FROM verification_records').all(),
    automationLogs: db.prepare('SELECT * FROM automation_logs').all(),
    userReports: db.prepare('SELECT * FROM user_reports').all(),
    auditLogs: db.prepare('SELECT * FROM audit_logs').all(),
    results: db.prepare('SELECT * FROM results').all(),
    siteSettings: db.prepare('SELECT * FROM site_settings').all(),
    savedJobs: db.prepare('SELECT * FROM saved_jobs').all(),
  };
}

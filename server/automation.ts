import cron, { type ScheduledTask } from 'node-cron';
import {
  checkAndMarkExpiredJobs,
  db,
  getSiteSettings,
  mapAutomationLog,
  mapJobSource,
  updateSiteSetting,
  writeAuditLog,
} from './db';
import { discoverOfficialSindhJobs } from './gemini';
import type { AutomationLog, Job } from '../src/shared/types';
import {
  computeDuplicateScore,
  getKarachiTodayIso,
  slugifyJobTitle,
} from '../src/shared/verificationRules';

let scheduledTask: ScheduledTask | null = null;
let isScanRunning = false;

export async function runAutomationScan(
  runType: 'scheduled' | 'manual' | 'retry',
  actor = 'automation-engine'
): Promise<AutomationLog> {
  if (isScanRunning) {
    throw new Error('An automation scan is already in progress.');
  }

  isScanRunning = true;
  const startedAt = new Date().toISOString();
  const insertRes = db
    .prepare(
      `INSERT INTO automation_logs (run_type, started_at, status, details)
       VALUES (?, ?, 'running', ?)`
    )
    .run(runType, startedAt, 'Starting daily official source verification & expiration sweep');

  const logId = Number(insertRes.lastInsertRowid);

  try {
    const expiredMarked = checkAndMarkExpiredJobs(actor);
    const sourceRows = db.prepare('SELECT * FROM job_sources WHERE is_enabled = 1').all() as Record<
      string,
      unknown
    >[];
    const sources = sourceRows.map(mapJobSource);

    let candidatesFound = 0;
    let duplicatesSkipped = 0;
    let savedPending = 0;
    let scanNotes = '';
    let finalStatus: AutomationLog['status'] = 'success';
    let errorMessage: string | null = null;

    if (!process.env.GEMINI_API_KEY?.trim() && !process.env.GEMINI_API_KEYS?.trim()) {
      finalStatus = 'partial';
      errorMessage =
        'GEMINI_API_KEY is not configured. Expired vacancy sweep completed; AI discovery skipped until secret is added.';
      scanNotes = `Marked ${expiredMarked} expired jobs. AI source scan paused waiting for GEMINI_API_KEY.`;
    } else {
      const discovery = await discoverOfficialSindhJobs(sources);
      candidatesFound = discovery.candidates.length;
      scanNotes = discovery.notes;

      const existingJobs = db
        .prepare('SELECT id, title, organization, deadline FROM jobs')
        .all() as Pick<Job, 'id' | 'title' | 'organization' | 'deadline'>[];

      const now = new Date().toISOString();
      const todayIso = getKarachiTodayIso();

      const insertJobStmt = db.prepare(`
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
          ?, ?, ?, 0, 0,
          0, ?, ?
        )
      `);

      for (const candidate of discovery.candidates) {
        const dup = computeDuplicateScore(candidate, existingJobs);
        if (dup.isDuplicate) {
          duplicatesSkipped++;
          continue;
        }

        const slug = slugifyJobTitle(candidate.title, `${Date.now().toString().slice(-5)}`);
        const status =
          candidate.fraudRiskLevel === 'High' ? 'Suspicious – Rejected' : 'Verification Pending';

        const jobInsert = insertJobStmt.run(
          slug,
          candidate.title,
          candidate.department,
          candidate.organization,
          candidate.sector,
          candidate.province,
          candidate.category,
          candidate.location,
          candidate.district,
          candidate.vacancies,
          candidate.qualification,
          candidate.experience,
          candidate.ageLimit,
          candidate.startDate,
          candidate.deadline,
          candidate.salary,
          candidate.applicationProcedure,
          candidate.officialAdvertisement,
          candidate.officialApplicationLink,
          candidate.originalSourceLink,
          status,
          todayIso,
          candidate.summary,
          candidate.fraudRiskLevel,
          JSON.stringify(candidate.fraudFlags),
          JSON.stringify(candidate.missingDetails),
          now,
          now
        );

        existingJobs.push({
          id: Number(jobInsert.lastInsertRowid),
          title: candidate.title,
          organization: candidate.organization,
          deadline: candidate.deadline,
        });
        savedPending++;

        writeAuditLog({
          actor,
          action: 'AUTOMATION_QUEUED_PENDING',
          targetType: 'job',
          targetId: String(jobInsert.lastInsertRowid),
          newState: status,
          notes: `Queued "${candidate.title}" for Administrator Approval (never auto-published)`,
        });
      }

      const updateSource = db.prepare(
        'UPDATE job_sources SET last_checked_at = ?, last_status = ? WHERE id = ?'
      );
      for (const src of sources) {
        updateSource.run(now, 'Scanned', src.id);
      }
    }

    const finishedAt = new Date().toISOString();
    updateSiteSetting('lastAutomationRun', finishedAt);

    db.prepare(
      `UPDATE automation_logs
       SET finished_at = ?, status = ?, sources_scanned = ?, candidates_found = ?,
           duplicates_skipped = ?, saved_pending = ?, expired_marked = ?,
           error_message = ?, details = ?
       WHERE id = ?`
    ).run(
      finishedAt,
      finalStatus,
      sources.length,
      candidatesFound,
      duplicatesSkipped,
      savedPending,
      expiredMarked,
      errorMessage,
      scanNotes,
      logId
    );

    const row = db.prepare('SELECT * FROM automation_logs WHERE id = ?').get(logId) as Record<
      string,
      unknown
    >;
    return mapAutomationLog(row);
  } catch (err) {
    const finishedAt = new Date().toISOString();
    const message = err instanceof Error ? err.message : String(err);
    db.prepare(
      `UPDATE automation_logs
       SET finished_at = ?, status = 'failed', error_message = ?, details = ?
       WHERE id = ?`
    ).run(finishedAt, message, 'Automation scan encountered an error and recorded details for retry.', logId);

    const row = db.prepare('SELECT * FROM automation_logs WHERE id = ?').get(logId) as Record<
      string,
      unknown
    >;
    return mapAutomationLog(row);
  } finally {
    isScanRunning = false;
  }
}

export function startDailyAutomationScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }

  // Daily 4:00 AM Pakistan Standard Time (Asia/Karachi)
  scheduledTask = cron.schedule(
    '0 4 * * *',
    async () => {
      const settings = getSiteSettings();
      if (!settings.automationEnabled) {
        return;
      }
      try {
        await runAutomationScan('scheduled', 'daily-cron-4am-pkt');
      } catch (err) {
        console.error('[Sindh Jobs Automation] Scheduled scan error:', err);
      }
    },
    {
      timezone: 'Asia/Karachi',
    }
  );
}

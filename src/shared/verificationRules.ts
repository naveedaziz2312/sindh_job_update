import { OFFICIAL_SINDH_DOMAINS } from './sindhData';
import type { Job, VerificationStatus } from './types';

export const NOT_ANNOUNCED = 'Not officially announced';

export interface FraudAnalysisResult {
  riskLevel: 'Low' | 'Medium' | 'High';
  flags: string[];
  isOfficialDomain: boolean;
  recommendedStatus: VerificationStatus;
}

const SUSPICIOUS_PAYMENT_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(easypaisa|jazzcash|sadapay|nayapay)\b/i, reason: 'Requests mobile wallet payment (EasyPaisa/JazzCash)' },
  { pattern: /\b(pay\s+fee\s+to\s+agent|processing\s+fee\s+to\s+personal|advance\s+payment|registration\s+charges\s+on\s+whatsapp)\b/i, reason: 'Suspicious advance fee or personal payment request' },
  { pattern: /\b(100%\s+guaranteed\s+job|backdoor|seat\s+booking|confirmed\s+appointment\s+without\s+test)\b/i, reason: 'Claims guaranteed appointment or bypasses merit testing' },
  { pattern: /\b(send\s+cv\s+on\s+whatsapp\s+only|whatsapp\s+for\s+appointment\s+letter)\b/i, reason: 'Directs recruitment solely through unverified WhatsApp number' },
  { pattern: /@[gG]mail\.com|@[yY]ahoo\.com|@[hH]otmail\.com/i, reason: 'Uses free webmail address instead of institutional domain' },
];

export function sanitizeJobField(value: string | null | undefined): string {
  if (!value) return NOT_ANNOUNCED;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === 'n/a' ||
    trimmed.toLowerCase() === 'unknown' ||
    trimmed.toLowerCase() === 'tbd' ||
    trimmed.toLowerCase() === 'none'
  ) {
    return NOT_ANNOUNCED;
  }
  return trimmed;
}

export function validateSafeHttpUrl(rawUrl: string): { valid: boolean; hostname: string; error?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, hostname: '', error: 'Only http and https URLs are permitted' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { valid: false, hostname: host, error: 'Private or loopback hostnames are blocked' };
    }
    return { valid: true, hostname: host };
  } catch {
    return { valid: false, hostname: '', error: 'Invalid URL format' };
  }
}

export function isOfficialSindhHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return OFFICIAL_SINDH_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function detectFraudSignals(input: {
  title: string;
  organization: string;
  sector: string;
  applicationProcedure: string;
  officialApplicationLink: string;
  originalSourceLink: string;
  rawText?: string;
}): FraudAnalysisResult {
  const flags: string[] = [];
  const combinedText = [
    input.title,
    input.organization,
    input.applicationProcedure,
    input.rawText ?? '',
  ].join('\n');

  for (const rule of SUSPICIOUS_PAYMENT_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      if (rule.reason.includes('free webmail') && input.sector === 'Private') {
        flags.push('Private listing uses free webmail contact; verify company registration before applying');
      } else {
        flags.push(rule.reason);
      }
    }
  }

  const sourceCheck = validateSafeHttpUrl(input.originalSourceLink);
  const applyCheck = validateSafeHttpUrl(input.officialApplicationLink);
  const isOfficialDomain =
    (sourceCheck.valid && isOfficialSindhHostname(sourceCheck.hostname)) ||
    (applyCheck.valid && isOfficialSindhHostname(applyCheck.hostname));

  if (!sourceCheck.valid) {
    flags.push('Original source URL is missing or invalid');
  } else if (input.sector === 'Government' && !isOfficialSindhHostname(sourceCheck.hostname)) {
    flags.push(`Government vacancy source (${sourceCheck.hostname}) is not on verified .gos.pk / .gov.pk / official portal allowlist`);
  }

  if (!applyCheck.valid) {
    flags.push('Official application link is missing or invalid');
  }

  const highSeverityTrigger = flags.some(
    (f) =>
      f.includes('EasyPaisa') ||
      f.includes('advance fee') ||
      f.includes('guaranteed') ||
      f.includes('WhatsApp')
  );

  let riskLevel: 'Low' | 'Medium' | 'High' = 'Low';
  if (highSeverityTrigger || flags.length >= 3) {
    riskLevel = 'High';
  } else if (flags.length > 0) {
    riskLevel = 'Medium';
  }

  let recommendedStatus: VerificationStatus = 'Verification Pending';
  if (riskLevel === 'High') {
    recommendedStatus = 'Suspicious – Rejected';
  } else if (riskLevel === 'Low' && isOfficialDomain) {
    recommendedStatus = 'Verification Pending';
  }

  return {
    riskLevel,
    flags,
    isOfficialDomain,
    recommendedStatus,
  };
}

function normalizeTokens(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return new Set(cleaned);
}

export function computeDuplicateScore(
  candidate: { title: string; organization: string; deadline?: string },
  existingJobs: Pick<Job, 'id' | 'title' | 'organization' | 'deadline'>[]
): { isDuplicate: boolean; matchedJobId: number | null; similarity: number } {
  const candTokens = normalizeTokens(`${candidate.title} ${candidate.organization}`);
  if (candTokens.size === 0) {
    return { isDuplicate: false, matchedJobId: null, similarity: 0 };
  }

  let bestScore = 0;
  let matchedJobId: number | null = null;

  for (const job of existingJobs) {
    const jobTokens = normalizeTokens(`${job.title} ${job.organization}`);
    if (jobTokens.size === 0) continue;

    let intersection = 0;
    for (const token of candTokens) {
      if (jobTokens.has(token)) intersection++;
    }
    const union = candTokens.size + jobTokens.size - intersection;
    const jaccard = union > 0 ? intersection / union : 0;
    const deadlineBonus =
      candidate.deadline &&
      candidate.deadline !== NOT_ANNOUNCED &&
      job.deadline === candidate.deadline
        ? 0.1
        : 0;

    const total = Math.min(1, jaccard + deadlineBonus);
    if (total > bestScore) {
      bestScore = total;
      matchedJobId = job.id;
    }
  }

  return {
    isDuplicate: bestScore >= 0.72,
    matchedJobId: bestScore >= 0.72 ? matchedJobId : null,
    similarity: Number(bestScore.toFixed(2)),
  };
}

export function getKarachiTodayIso(referenceDate = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(referenceDate);
}

export function isJobExpired(deadlineStr: string, referenceDate = new Date()): boolean {
  if (!deadlineStr || deadlineStr === NOT_ANNOUNCED) return false;
  const isoMatch = deadlineStr.match(/^\d{4}-\d{2}-\d{2}$/);
  if (!isoMatch) {
    const parsed = new Date(deadlineStr);
    if (Number.isNaN(parsed.getTime())) return false;
    const todayIso = getKarachiTodayIso(referenceDate);
    return parsed.toISOString().slice(0, 10) < todayIso;
  }
  const todayIso = getKarachiTodayIso(referenceDate);
  return deadlineStr < todayIso;
}

export function daysUntilDeadline(deadlineStr: string, referenceDate = new Date()): number | null {
  if (!deadlineStr || deadlineStr === NOT_ANNOUNCED) return null;
  const todayIso = getKarachiTodayIso(referenceDate);
  const start = new Date(`${todayIso}T00:00:00Z`).getTime();
  const target = new Date(`${deadlineStr}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return null;
  return Math.round((target - start) / (1000 * 60 * 60 * 24));
}

export function slugifyJobTitle(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
  return suffix ? `${base}-${suffix}` : base;
}

import { GoogleGenAI, Type } from '@google/genai';
import type { JobCategory, JobProvince, JobSector, JobSource } from '../src/shared/types';
import {
  detectFraudSignals,
  NOT_ANNOUNCED,
  sanitizeJobField,
  validateSafeHttpUrl,
} from '../src/shared/verificationRules';

let keyRotationIndex = 0;

function getApiKeys(): string[] {
  const pool = new Set<string>();
  const primary = process.env.GEMINI_API_KEY?.trim();
  if (primary) pool.add(primary);
  const multi = process.env.GEMINI_API_KEYS?.trim();
  if (multi) {
    for (const k of multi.split(',')) {
      const cleaned = k.trim();
      if (cleaned) pool.add(cleaned);
    }
  }
  return Array.from(pool);
}

function getNextClient(): { client: GoogleGenAI; keyCount: number } {
  const keys = getApiKeys();
  if (keys.length === 0) {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets. Add it in Settings -> Secrets.'
    );
  }
  const key = keys[keyRotationIndex % keys.length];
  keyRotationIndex = (keyRotationIndex + 1) % keys.length;
  return {
    client: new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }),
    keyCount: keys.length,
  };
}

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error(
      'Gemini API rate or quota limit reached (429 RESOURCE_EXHAUSTED). Add a billing-enabled key or rotation keys (GEMINI_API_KEYS) in Settings -> Secrets, or retry shortly.'
    );
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return new Error(
      'Gemini API key was rejected (400/403). Verify GEMINI_API_KEY in Settings -> Secrets.'
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

async function withGeminiRetry<T>(fn: (ai: GoogleGenAI) => Promise<T>): Promise<T> {
  const keys = getApiKeys();
  const maxAttempts = Math.max(2, Math.min(4, keys.length + 1));
  let lastErr: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const { client } = getNextClient();
      return await fn(client);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === maxAttempts - 1) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw formatGeminiError(lastErr);
}

export async function checkGeminiApiConnection(): Promise<{
  configured: boolean;
  keyCount: number;
  connected: boolean;
  model: string;
  message: string;
}> {
  const keys = getApiKeys();
  if (keys.length === 0) {
    return {
      configured: false,
      keyCount: 0,
      connected: false,
      model: 'gemini-4-hydrogen',
      message: 'GEMINI_API_KEY is not configured in environment secrets.',
    };
  }
  try {
    const resp = await withGeminiRetry((ai) =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: 'Respond with exactly: OK',
      })
    );
    return {
      configured: true,
      keyCount: keys.length,
      connected: Boolean(resp.text),
      model: 'gemini-4-hydrogen',
      message: `Connected (${keys.length} key${keys.length > 1 ? 's' : ''} in rotation pool).`,
    };
  } catch (err) {
    return {
      configured: true,
      keyCount: keys.length,
      connected: false,
      model: 'gemini-4-hydrogen',
      message: err instanceof Error ? err.message : 'Gemini connection failed.',
    };
  }
}

export interface ExtractedJobResult {
  title: string;
  department: string;
  organization: string;
  sector: JobSector;
  province: JobProvince;
  category: JobCategory;
  location: string;
  district: string;
  vacancies: string;
  qualification: string;
  experience: string;
  ageLimit: string;
  startDate: string;
  deadline: string;
  salary: string;
  applicationProcedure: string;
  officialAdvertisement: string;
  officialApplicationLink: string;
  originalSourceLink: string;
  summary: string;
  missingDetails: string[];
  aiSuspiciousNotes: string[];
  fraudRiskLevel: 'Low' | 'Medium' | 'High';
  fraudFlags: string[];
}

const VALID_SECTORS: JobSector[] = ['Government', 'Private', 'Semi-Government', 'Internship'];
const VALID_PROVINCES: JobProvince[] = ['Sindh', 'Federal', 'Punjab', 'KPK', 'Balochistan', 'All Pakistan'];
const VALID_CATEGORIES: JobCategory[] = [
  'Sindh Government',
  'Federal Government',
  'Punjab Government',
  'KPK Government',
  'Balochistan Government',
  'SPSC',
  'STS / IBA Sukkur',
  'Education Department',
  'Health Department',
  'Sindh Police',
  'Banking & Finance',
  'Teaching & University',
  'Engineering',
  'Medical',
  'Private Sector',
  'Internship & Fresh Graduates',
];

export async function extractJobFromAdvertisement(input: {
  text?: string;
  fileBase64?: string;
  mimeType?: string;
  sourceUrl?: string;
}): Promise<ExtractedJobResult> {
  const hasText = Boolean(input.text && input.text.trim().length > 0);
  const hasFile = Boolean(input.fileBase64 && input.mimeType);
  if (!hasText && !hasFile) {
    throw new Error('Provide advertisement text, Urdu/English copy, or a PDF/image file.');
  }

  const systemInstruction = `You are a strict job verification analyst for Sindh Jobs (Sindh, Pakistan).
Your job is to extract structured vacancy data from official Urdu or English job advertisements (text, images, or PDFs).
CRITICAL ANTI-FABRICATION RULES:
1. NEVER invent, guess, or fabricate missing fields (vacancies, salary, dates, links, experience, age limits).
2. If any field is not explicitly present in the advertisement, return exactly "${NOT_ANNOUNCED}".
3. NEVER invent an official application URL or source URL. Only use URLs explicitly visible in the advertisement or provided sourceUrl.
4. Translate Urdu details cleanly into clear professional English while preserving exact post titles, BPS grades, dates (convert dates to YYYY-MM-DD if clearly stated, otherwise "${NOT_ANNOUNCED}"), and Sindh district names.
5. List every missing critical application detail in missingDetails.
6. Flag any suspicious payment demands (EasyPaisa/JazzCash fees to personal numbers, WhatsApp-only appointment letters, guaranteed jobs, unofficial Gmail contacts for Govt roles) in aiSuspiciousNotes.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (hasFile && input.fileBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.fileBase64,
      },
    });
  }
  parts.push({
    text: `Analyze this Sindh job advertisement and extract all structured fields strictly without inventing anything.
Provided sourceUrl: ${input.sourceUrl || NOT_ANNOUNCED}
Advertisement Text:
${input.text || '(See attached document/image)'}`,
  });

  const response = await withGeminiRetry((ai) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            department: { type: Type.STRING },
            organization: { type: Type.STRING },
            sector: { type: Type.STRING },
            province: { type: Type.STRING },
            category: { type: Type.STRING },
            location: { type: Type.STRING },
            district: { type: Type.STRING },
            vacancies: { type: Type.STRING },
            qualification: { type: Type.STRING },
            experience: { type: Type.STRING },
            ageLimit: { type: Type.STRING },
            startDate: { type: Type.STRING },
            deadline: { type: Type.STRING },
            salary: { type: Type.STRING },
            applicationProcedure: { type: Type.STRING },
            officialAdvertisement: { type: Type.STRING },
            officialApplicationLink: { type: Type.STRING },
            originalSourceLink: { type: Type.STRING },
            summary: { type: Type.STRING },
            missingDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
            aiSuspiciousNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'organization', 'sector', 'category', 'district', 'summary'],
        },
      },
    })
  );

  const rawJson = (response.text || '{}').trim();
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;

  const sector = VALID_SECTORS.includes(parsed.sector as JobSector)
    ? (parsed.sector as JobSector)
    : 'Government';
  const province = VALID_PROVINCES.includes(parsed.province as JobProvince)
    ? (parsed.province as JobProvince)
    : 'Sindh';
  const category = VALID_CATEGORIES.includes(parsed.category as JobCategory)
    ? (parsed.category as JobCategory)
    : 'Sindh Government';

  const officialAppLink = sanitizeJobField(String(parsed.officialApplicationLink || ''));
  const origSourceLink = sanitizeJobField(
    String(parsed.originalSourceLink || input.sourceUrl || '')
  );

  const fraudCheck = detectFraudSignals({
    title: sanitizeJobField(String(parsed.title || '')),
    organization: sanitizeJobField(String(parsed.organization || '')),
    sector,
    applicationProcedure: sanitizeJobField(String(parsed.applicationProcedure || '')),
    officialApplicationLink: officialAppLink,
    originalSourceLink: origSourceLink,
    rawText: input.text || '',
  });

  const aiSuspiciousNotes = Array.isArray(parsed.aiSuspiciousNotes)
    ? parsed.aiSuspiciousNotes.map(String).filter(Boolean)
    : [];
  const combinedFlags = Array.from(new Set([...fraudCheck.flags, ...aiSuspiciousNotes]));

  return {
    title: sanitizeJobField(String(parsed.title || '')),
    department: sanitizeJobField(String(parsed.department || '')),
    organization: sanitizeJobField(String(parsed.organization || '')),
    sector,
    province,
    category,
    location: sanitizeJobField(String(parsed.location || '')),
    district: sanitizeJobField(String(parsed.district || 'All Sindh')),
    vacancies: sanitizeJobField(String(parsed.vacancies || '')),
    qualification: sanitizeJobField(String(parsed.qualification || '')),
    experience: sanitizeJobField(String(parsed.experience || '')),
    ageLimit: sanitizeJobField(String(parsed.ageLimit || '')),
    startDate: sanitizeJobField(String(parsed.startDate || '')),
    deadline: sanitizeJobField(String(parsed.deadline || '')),
    salary: sanitizeJobField(String(parsed.salary || '')),
    applicationProcedure: sanitizeJobField(String(parsed.applicationProcedure || '')),
    officialAdvertisement: sanitizeJobField(String(parsed.officialAdvertisement || '')),
    officialApplicationLink: validateSafeHttpUrl(officialAppLink).valid
      ? officialAppLink
      : NOT_ANNOUNCED,
    originalSourceLink: validateSafeHttpUrl(origSourceLink).valid ? origSourceLink : NOT_ANNOUNCED,
    summary: sanitizeJobField(String(parsed.summary || '')),
    missingDetails: Array.isArray(parsed.missingDetails)
      ? parsed.missingDetails.map(String).filter(Boolean)
      : [],
    aiSuspiciousNotes,
    fraudRiskLevel:
      aiSuspiciousNotes.length > 0 && fraudCheck.riskLevel === 'Low'
        ? 'Medium'
        : fraudCheck.riskLevel,
    fraudFlags: combinedFlags,
  };
}

export async function discoverOfficialSindhJobs(sources: JobSource[]): Promise<{
  candidates: ExtractedJobResult[];
  groundingUrls: string[];
  notes: string;
}> {
  const activeDomains = sources.filter((s) => s.isEnabled).map((s) => s.domain);
  if (activeDomains.length === 0) {
    return { candidates: [], groundingUrls: [], notes: 'No enabled official sources configured.' };
  }

  const domainQuery = activeDomains.map((d) => `site:${d}`).join(' OR ');
  const searchPrompt = `Find recently announced genuine job vacancies in Sindh and Pakistan from official portals (${domainQuery}).
Only report vacancies actually found in search results from official Sindh government, Federal FPSC, Punjab PPSC, KPK KPPSC, Balochistan BPSC, SPSC, STS IBA Sukkur, Sindh Police, Education, or Health portals.
For each found vacancy, provide exact title, organization, department, province (Sindh/Federal/Punjab/KPK/Balochistan/All Pakistan), district(s), qualification, application deadline (YYYY-MM-DD if stated, else "${NOT_ANNOUNCED}"), summary, and exact official URL found in search.`;

  const searchResp = await withGeminiRetry((ai) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const chunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const groundingUrls: string[] = [];
  for (const chunk of chunks) {
    const uri = (chunk as { web?: { uri?: string } })?.web?.uri;
    if (uri && validateSafeHttpUrl(uri).valid) {
      groundingUrls.push(uri);
    }
  }

  const rawFindings = (searchResp.text || '').trim();
  if (!rawFindings) {
    return {
      candidates: [],
      groundingUrls,
      notes: 'Search returned no new verified postings.',
    };
  }

  const structResp = await withGeminiRetry((ai) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Convert only the genuinely grounded Sindh & Pakistan vacancies below into a JSON array of up to 5 jobs.
NEVER invent URLs—only use URLs from Grounding URLs below or "${NOT_ANNOUNCED}".
NEVER invent vacancies or dates—use "${NOT_ANNOUNCED}" when absent.

Grounding URLs:
${groundingUrls.join('\n') || 'None'}

Findings:
${rawFindings}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              department: { type: Type.STRING },
              organization: { type: Type.STRING },
              sector: { type: Type.STRING },
              province: { type: Type.STRING },
              category: { type: Type.STRING },
              location: { type: Type.STRING },
              district: { type: Type.STRING },
              vacancies: { type: Type.STRING },
              qualification: { type: Type.STRING },
              experience: { type: Type.STRING },
              ageLimit: { type: Type.STRING },
              startDate: { type: Type.STRING },
              deadline: { type: Type.STRING },
              salary: { type: Type.STRING },
              applicationProcedure: { type: Type.STRING },
              officialAdvertisement: { type: Type.STRING },
              officialApplicationLink: { type: Type.STRING },
              originalSourceLink: { type: Type.STRING },
              summary: { type: Type.STRING },
              missingDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'organization', 'district', 'summary'],
          },
        },
      },
    })
  );

  const items = JSON.parse((structResp.text || '[]').trim()) as Array<Record<string, unknown>>;
  const candidates: ExtractedJobResult[] = [];

  for (const item of items) {
    const title = sanitizeJobField(String(item.title || ''));
    const org = sanitizeJobField(String(item.organization || ''));
    if (title === NOT_ANNOUNCED || org === NOT_ANNOUNCED) continue;

    const sector = VALID_SECTORS.includes(item.sector as JobSector)
      ? (item.sector as JobSector)
      : 'Government';
    const province = VALID_PROVINCES.includes(item.province as JobProvince)
      ? (item.province as JobProvince)
      : 'Sindh';
    const category = VALID_CATEGORIES.includes(item.category as JobCategory)
      ? (item.category as JobCategory)
      : 'Sindh Government';

    const origLink = sanitizeJobField(String(item.originalSourceLink || ''));
    const appLink = sanitizeJobField(String(item.officialApplicationLink || ''));

    const fraudCheck = detectFraudSignals({
      title,
      organization: org,
      sector,
      applicationProcedure: sanitizeJobField(String(item.applicationProcedure || '')),
      officialApplicationLink: appLink,
      originalSourceLink: origLink,
    });

    candidates.push({
      title,
      department: sanitizeJobField(String(item.department || org)),
      organization: org,
      sector,
      province,
      category,
      location: sanitizeJobField(String(item.location || province)),
      district: sanitizeJobField(String(item.district || 'All Sindh')),
      vacancies: sanitizeJobField(String(item.vacancies || '')),
      qualification: sanitizeJobField(String(item.qualification || '')),
      experience: sanitizeJobField(String(item.experience || '')),
      ageLimit: sanitizeJobField(String(item.ageLimit || '')),
      startDate: sanitizeJobField(String(item.startDate || '')),
      deadline: sanitizeJobField(String(item.deadline || '')),
      salary: sanitizeJobField(String(item.salary || '')),
      applicationProcedure: sanitizeJobField(String(item.applicationProcedure || '')),
      officialAdvertisement: sanitizeJobField(String(item.officialAdvertisement || '')),
      officialApplicationLink: validateSafeHttpUrl(appLink).valid ? appLink : NOT_ANNOUNCED,
      originalSourceLink: validateSafeHttpUrl(origLink).valid ? origLink : NOT_ANNOUNCED,
      summary: sanitizeJobField(String(item.summary || '')),
      missingDetails: Array.isArray(item.missingDetails) ? item.missingDetails.map(String) : [],
      aiSuspiciousNotes: [],
      fraudRiskLevel: fraudCheck.riskLevel,
      fraudFlags: fraudCheck.flags,
    });
  }

  return {
    candidates,
    groundingUrls: Array.from(new Set(groundingUrls)),
    notes: `Scanned ${activeDomains.length} official portals; found ${candidates.length} grounded candidate(s).`,
  };
}

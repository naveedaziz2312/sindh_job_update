export type VerificationStatus =
  | 'Verified Official Source'
  | 'Verification Pending'
  | 'Suspicious – Rejected'
  | 'Expired';

export type JobSector = 'Government' | 'Private' | 'Semi-Government' | 'Internship';

export type JobProvince =
  | 'Sindh'
  | 'Federal'
  | 'Punjab'
  | 'KPK'
  | 'Balochistan'
  | 'All Pakistan';

export type JobCategory =
  | 'Sindh Government'
  | 'Federal Government'
  | 'Punjab Government'
  | 'KPK Government'
  | 'Balochistan Government'
  | 'SPSC'
  | 'STS / IBA Sukkur'
  | 'Education Department'
  | 'Health Department'
  | 'Sindh Police'
  | 'Banking & Finance'
  | 'Teaching & University'
  | 'Engineering'
  | 'Medical'
  | 'Private Sector'
  | 'Internship & Fresh Graduates';

export interface Job {
  id: number;
  slug: string;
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
  verificationStatus: VerificationStatus;
  lastVerifiedDate: string;
  summary: string;
  fraudRiskLevel: 'Low' | 'Medium' | 'High';
  fraudFlags: string[];
  missingDetails: string[];
  isPublished: boolean;
  isTrending: boolean;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: number;
  name: string;
  slug: string;
  sector: JobSector;
  officialDomain: string;
  description: string;
  activeJobsCount?: number;
}

export interface District {
  id: number;
  name: string;
  division: string;
  activeJobsCount?: number;
}

export interface JobSource {
  id: number;
  name: string;
  url: string;
  domain: string;
  category: string;
  isEnabled: boolean;
  lastCheckedAt: string | null;
  lastStatus: string;
}

export interface AutomationLog {
  id: number;
  runType: 'scheduled' | 'manual' | 'retry';
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'success' | 'partial' | 'failed';
  sourcesScanned: number;
  candidatesFound: number;
  duplicatesSkipped: number;
  savedPending: number;
  expiredMarked: number;
  errorMessage: string | null;
  details: string;
}

export interface UserReport {
  id: number;
  jobId: number | null;
  jobTitle: string;
  reporterEmail: string;
  reason: string;
  details: string;
  evidenceUrl: string;
  status: 'open' | 'investigating' | 'resolved_fake' | 'dismissed';
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  previousState: string;
  newState: string;
  notes: string;
  createdAt: string;
}

export interface ExamResult {
  id: number;
  title: string;
  organization: string;
  category: string;
  announcedDate: string;
  officialResultLink: string;
  summary: string;
  verificationStatus: VerificationStatus;
}

export interface Advertisement {
  id: number;
  title: string;
  sponsorName: string;
  placement: 'sidebar' | 'job_detail_bottom' | 'directory_banner';
  targetUrl: string;
  copy: string;
  isSponsored: boolean;
  isActive: boolean;
}

export interface SiteSettings {
  automationEnabled: boolean;
  automationCronTime: string;
  automationTimezone: string;
  monetizationEnabled: boolean;
  adsensePublisherId: string;
  seoTitleSuffix: string;
  seoDefaultDescription: string;
  contactEmail: string;
  lastAutomationRun: string | null;
}

export interface AdminStats {
  totalJobs: number;
  verifiedJobs: number;
  pendingJobs: number;
  rejectedJobs: number;
  expiredJobs: number;
  openReports: number;
  newsletterCount: number;
  totalViews: number;
  dailyTraffic: { date: string; views: number }[];
  automationEnabled: boolean;
  lastRun: AutomationLog | null;
}

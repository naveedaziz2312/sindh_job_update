import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeDepartmentSuggestions,
  normalizeSearchQuery,
  splitHighlightSegments,
} from './searchSuggestions';
import {
  computeDuplicateScore,
  detectFraudSignals,
  isJobExpired,
  isOfficialSindhHostname,
  NOT_ANNOUNCED,
  sanitizeJobField,
  validateSafeHttpUrl,
} from './verificationRules';

test('sanitizeJobField replaces missing or vague strings with Not officially announced', () => {
  assert.equal(sanitizeJobField(''), NOT_ANNOUNCED);
  assert.equal(sanitizeJobField('  N/A  '), NOT_ANNOUNCED);
  assert.equal(sanitizeJobField(undefined), NOT_ANNOUNCED);
  assert.equal(sanitizeJobField('BPS-17'), 'BPS-17');
});

test('validateSafeHttpUrl blocks javascript:, data:, and loopback hosts', () => {
  assert.equal(validateSafeHttpUrl('javascript:alert(1)').valid, false);
  assert.equal(validateSafeHttpUrl('http://127.0.0.1:8080/test').valid, false);
  assert.equal(validateSafeHttpUrl('http://169.254.169.254/latest').valid, false);
  assert.equal(validateSafeHttpUrl('https://spsc.gos.pk/jobs').valid, true);
});

test('isOfficialSindhHostname recognizes authorized Sindh and Pakistan portals', () => {
  assert.equal(isOfficialSindhHostname('spsc.gos.pk'), true);
  assert.equal(isOfficialSindhHostname('www.sindhpolice.gov.pk'), true);
  assert.equal(isOfficialSindhHostname('apply.sts.net.pk'), true);
  assert.equal(isOfficialSindhHostname('www.fpsc.gov.pk'), true);
  assert.equal(isOfficialSindhHostname('www.ppsc.gop.pk'), true);
  assert.equal(isOfficialSindhHostname('www.kppsc.gov.pk'), true);
  assert.equal(isOfficialSindhHostname('bpsc.gob.pk'), true);
  assert.equal(isOfficialSindhHostname('fake-sindh-jobs-portal.xyz'), false);
});

test('detectFraudSignals flags EasyPaisa payment scams and unofficial government domains', () => {
  const scam = detectFraudSignals({
    title: 'Direct Govt Clerk Appointment',
    organization: 'Sindh Secretariat',
    sector: 'Government',
    applicationProcedure: 'Send 1500 fee via EasyPaisa and WhatsApp for appointment letter',
    officialApplicationLink: 'https://unofficial-agent-blog.xyz/apply',
    originalSourceLink: 'https://unofficial-agent-blog.xyz/post',
  });
  assert.equal(scam.riskLevel, 'High');
  assert.equal(scam.recommendedStatus, 'Suspicious – Rejected');
  assert.ok(scam.flags.length >= 2);

  const genuine = detectFraudSignals({
    title: 'Medical Officer BPS-17',
    organization: 'SPSC',
    sector: 'Government',
    applicationProcedure: 'Apply online on spsc.gos.pk with NBP challan.',
    officialApplicationLink: 'https://spsc.gos.pk',
    originalSourceLink: 'https://spsc.gos.pk',
  });
  assert.equal(genuine.riskLevel, 'Low');
  assert.equal(genuine.isOfficialDomain, true);
  assert.equal(genuine.flags.length, 0);
});

test('computeDuplicateScore detects duplicate vacancies accurately', () => {
  const existing = [
    {
      id: 1,
      title: 'Medical Officer (BPS-17) & Women Medical Officer (BPS-17)',
      organization: 'Sindh Public Service Commission (SPSC)',
      deadline: '2026-12-22',
    },
  ];
  const dup = computeDuplicateScore(
    {
      title: 'Medical Officer BPS-17 and Women Medical Officer BPS-17',
      organization: 'Sindh Public Service Commission SPSC',
      deadline: '2026-12-22',
    },
    existing
  );
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.matchedJobId, 1);

  const fresh = computeDuplicateScore(
    {
      title: 'Civil Engineer Irrigation BPS-17',
      organization: 'Irrigation Department Sindh',
      deadline: '2026-12-30',
    },
    existing
  );
  assert.equal(fresh.isDuplicate, false);
});

test('isJobExpired checks deadline against Asia/Karachi date', () => {
  const ref = new Date('2026-11-27T07:00:00Z'); // 2026-11-27 12:00 PKT
  assert.equal(isJobExpired('2026-11-10', ref), true);
  assert.equal(isJobExpired('2026-12-10', ref), false);
  assert.equal(isJobExpired(NOT_ANNOUNCED, ref), false);
});

test('searchSuggestions helpers normalize queries, split highlight segments safely, and merge departments', () => {
  assert.equal(normalizeSearchQuery('  Sindh   Police  '), 'Sindh Police');
  assert.deepEqual(splitHighlightSegments('Medical Officer (BPS-17)', 'medical'), [
    { text: 'Medical', match: true },
    { text: ' Officer (BPS-17)', match: false },
  ]);

  const merged = mergeDepartmentSuggestions(
    [
      {
        id: 1,
        name: 'Health Department Government of Sindh',
        slug: 'health-dept',
        officialDomain: 'sindhhealth.gov.pk',
        activeJobsCount: 1,
      },
    ],
    [
      { name: 'Health Department Government of Sindh', count: 2 },
      { name: 'Federal Government', count: 1 },
    ]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].name, 'Health Department Government of Sindh');
  assert.equal(merged[0].activeJobsCount, 2);
  assert.equal(merged[1].name, 'Federal Government');
});

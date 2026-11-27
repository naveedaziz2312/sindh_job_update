import type { Job } from '../shared/types';
import { NOT_ANNOUNCED } from '../shared/verificationRules';

export function updatePageSeo(params: {
  title: string;
  description: string;
  canonicalPath?: string;
  jobPosting?: Job | null;
}) {
  document.title = params.title;

  const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('name', 'description', params.description);
  setMeta('property', 'og:title', params.title);
  setMeta('property', 'og:description', params.description);
  setMeta('name', 'twitter:title', params.title);
  setMeta('name', 'twitter:description', params.description);

  const canonicalUrl = `${window.location.origin}${params.canonicalPath || window.location.pathname}`;
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);
  setMeta('property', 'og:url', canonicalUrl);

  const existingJsonLd = document.getElementById('job-posting-jsonld');
  if (existingJsonLd) {
    existingJsonLd.remove();
  }

  // Only emit JobPosting structured data for genuine verified active listings
  if (
    params.jobPosting &&
    params.jobPosting.verificationStatus === 'Verified Official Source' &&
    params.jobPosting.isPublished
  ) {
    const job = params.jobPosting;
    const ld: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: job.title,
      description: `${job.summary} Qualification: ${job.qualification}. Application Procedure: ${job.applicationProcedure}`,
      datePosted: job.startDate !== NOT_ANNOUNCED ? job.startDate : job.lastVerifiedDate,
      employmentType: job.sector === 'Internship' ? 'INTERN' : 'FULL_TIME',
      hiringOrganization: {
        '@type': 'Organization',
        name: job.organization,
        sameAs:
          job.originalSourceLink !== NOT_ANNOUNCED ? job.originalSourceLink : undefined,
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: job.province === 'Sindh' ? job.district : job.location,
          addressRegion: job.province || 'Sindh',
          addressCountry: 'PK',
        },
      },
    };
    if (job.deadline !== NOT_ANNOUNCED) {
      ld.validThrough = `${job.deadline}T23:59:59+05:00`;
    }
    const script = document.createElement('script');
    script.id = 'job-posting-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }
}

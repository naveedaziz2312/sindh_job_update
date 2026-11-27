export type Language = 'en' | 'ur';

export const PORTAL_CONTACT = {
  phoneDisplay: '0301-3986828',
  phoneRaw: '03013986828',
  telHref: 'tel:+923013986828',
  whatsappDirectUrl: 'https://wa.me/923013986828',
  whatsappQrUrl: 'https://wa.me/qr/4EDIL537HLOUD1',
  facebookUrl: 'https://www.facebook.com/share/1Z5XPXNhtC/',
};

export const UI_COPY: Record<
  Language,
  {
    brand: string;
    subtitleTag: string;
    nav: {
      home: string;
      latest: string;
      gov: string;
      private: string;
      departments: string;
      results: string;
      about: string;
      contact: string;
      saved: string;
      admin: string;
    };
    hero: {
      kicker: string;
      title: string;
      desc: string;
      searchPlaceholder: string;
      allDistricts: string;
      allProvinces: string;
      searchBtn: string;
      activeVerified: string;
      sindhDistricts: string;
      dailyUpdate: string;
      dailyUpdateVal: string;
      gateTitle: string;
      gateDesc: string;
    };
    sections: {
      latestTitle: string;
      latestDesc: string;
      browseAll: string;
      allSectors: string;
      government: string;
      private: string;
      provincesTitle: string;
      provincesDesc: string;
      categoriesTitle: string;
      categoriesDesc: string;
      districtsTitle: string;
      districtsDesc: string;
      trendingTitle: string;
      deadlinesTitle: string;
      expiredTitle: string;
      guidanceTitle: string;
      alertsTitle: string;
      alertsDesc: string;
      subscribeBtn: string;
    };
    jobCard: {
      viewDetails: string;
      verifiedLabel: string;
      expiredLabel: string;
      qualification: string;
      deadline: string;
    };
    community: {
      whatsappBtn: string;
      whatsappTitle: string;
      facebookLabel: string;
      callLabel: string;
    };
    search: {
      placeholder: string;
      ariaLabel: string;
      jobsGroup: string;
      deptsGroup: string;
      noResults: string;
      viewAllPrefix: string;
      searching: string;
      activeCount: string;
      clear: string;
    };
  }
> = {
  en: {
    brand: 'Sindh Jobs',
    subtitleTag: 'Pakistan Jobs Portal',
    nav: {
      home: 'Home',
      latest: 'Latest Jobs',
      gov: 'Government',
      private: 'Private',
      departments: 'Departments',
      results: 'Results',
      about: 'About',
      contact: 'Contact',
      saved: 'Saved',
      admin: 'Admin Portal',
    },
    hero: {
      kicker: 'Official Source Verification · Sindh & All Pakistan Portals',
      title: 'Genuine Jobs Across Sindh & Pakistan, Verified Before Publication.',
      desc: 'Discover verified Sindh Government, Federal, Punjab, KPK, Balochistan, SPSC, STS IBA Sukkur, Banking, Teaching, Medical, Police, and Private sector vacancies without fake agents.',
      searchPlaceholder: 'Title, SPSC, FPSC, STS, Police, Medical...',
      allDistricts: 'All Districts',
      allProvinces: 'All Pakistan',
      searchBtn: 'Search Jobs',
      activeVerified: 'Active Verified',
      sindhDistricts: 'Sindh Districts',
      dailyUpdate: 'Daily Auto Update',
      dailyUpdateVal: '04:00 AM PKT',
      gateTitle: 'Strict Human + AI Verification Gate',
      gateDesc:
        'Automated scans run every morning at 04:00 AM PKT and wait in Administrator Approval until official circulars are confirmed.',
    },
    sections: {
      latestTitle: 'Latest Verified Pakistan & Sindh Jobs',
      latestDesc: 'Current openings linked directly to official announcements.',
      browseAll: 'Browse All',
      allSectors: 'All Sectors',
      government: 'Government',
      private: 'Private',
      provincesTitle: 'Browse by Province & Region',
      provincesDesc: 'Direct access to Sindh, Federal, Punjab, KPK, and Balochistan portals.',
      categoriesTitle: 'Recruitment Categories',
      categoriesDesc: 'Jump straight to commissions, testing agencies, and career tracks.',
      districtsTitle: 'District-Wise Sindh Jobs',
      districtsDesc:
        'Covering Karachi, Hyderabad, Sukkur, Larkana, Jacobabad, Kashmore (Kandhkot), Shikarpur, Khairpur, Ghotki, Dadu, Badin, Thatta, and all interior districts.',
      trendingTitle: 'Trending Vacancies',
      deadlinesTitle: 'Upcoming Deadlines',
      expiredTitle: 'Recently Expired Jobs',
      guidanceTitle: 'Career Guidance & Anti-Fraud Protection',
      alertsTitle: 'Daily Verified Job Alerts',
      alertsDesc:
        'Receive verified Sindh & Pakistan job digests matching your district and department.',
      subscribeBtn: 'Subscribe to Verified Alerts',
    },
    jobCard: {
      viewDetails: 'View Details',
      verifiedLabel: 'Verified Official Source',
      expiredLabel: 'Expired',
      qualification: 'Qualification',
      deadline: 'Deadline',
    },
    community: {
      whatsappBtn: 'WhatsApp Alerts',
      whatsappTitle: 'Join or message Sindh Jobs on WhatsApp',
      facebookLabel: 'Follow Facebook Page',
      callLabel: 'Direct Helpline',
    },
    search: {
      placeholder: 'Search jobs or departments...',
      ariaLabel: 'Search jobs and departments',
      jobsGroup: 'Matching Job Titles',
      deptsGroup: 'Departments',
      noResults: 'No matching jobs or departments found.',
      viewAllPrefix: 'Search all jobs for',
      searching: 'Searching...',
      activeCount: 'active',
      clear: 'Clear search',
    },
  },
  ur: {
    brand: 'سندھ جابز',
    subtitleTag: 'پاکستان جابز پورٹل',
    nav: {
      home: 'ہوم',
      latest: 'تازہ ترین نوکریاں',
      gov: 'سرکاری نوکریاں',
      private: 'پرائیویٹ',
      departments: 'محکمے',
      results: 'نتائج',
      about: 'ہمارے بارے میں',
      contact: 'رابطہ',
      saved: 'محفوظ',
      admin: 'ایڈمن پورٹل',
    },
    hero: {
      kicker: 'سرکاری ذرائع سے تصدیق شدہ · سندھ اور پورا پاکستان',
      title: 'سندھ اور پاکستان بھر کی مستند نوکریاں، اشاعت سے پہلے مکمل تصدیق کے ساتھ۔',
      desc: 'سندھ حکومت، وفاقی، پنجاب، کے پی کے، بلوچستان، ایس پی ایس سی، ایس ٹی ایس آئی بی اے سکھر، بینکنگ، ٹیچنگ، میڈیکل، پولیس اور پرائیویٹ سیکٹر کی تصدیق شدہ آسامیاں حاصل کریں۔',
      searchPlaceholder: 'عہدہ، محکمہ، SPSC، STS یا شہر لکھیں...',
      allDistricts: 'تمام اضلاع',
      allProvinces: 'پورا پاکستان',
      searchBtn: 'تلاش کریں',
      activeVerified: 'تصدیق شدہ نوکریاں',
      sindhDistricts: 'سندھ کے اضلاع',
      dailyUpdate: 'روزانہ خودکار اپڈیٹ',
      dailyUpdateVal: 'صبح 4:00 بجے',
      gateTitle: 'انسان اور AI تصدیق کا سخت نظام',
      gateDesc:
        'روزانہ صبح 4:00 بجے خودکار اسکین کے بعد ہر اشتہار ایڈمن کی منظوری تک ڈرافٹ میں رہتا ہے۔',
    },
    sections: {
      latestTitle: 'تازہ ترین تصدیق شدہ نوکریاں',
      latestDesc: 'سرکاری اشتہارات اور مستند اداروں سے براہ راست لنک شدہ آسامیاں۔',
      browseAll: 'تمام دیکھیں',
      allSectors: 'تمام شعبے',
      government: 'سرکاری',
      private: 'پرائیویٹ',
      provincesTitle: 'صوبے اور وفاق کے مطابق نوکریاں',
      provincesDesc: 'سندھ، وفاقی، پنجاب، خیبرپختونخوا اور بلوچستان کی آسامیاں۔',
      categoriesTitle: 'بھرتی کے شعبے',
      categoriesDesc: 'پبلک سروس کمیشن، ٹیسٹنگ سروسز اور کیریئر کیٹیگریز۔',
      districtsTitle: 'ضلع کے لحاظ سے سندھ جابز',
      districtsDesc:
        'کراچی، حیدرآباد، سکھر، لاڑکانہ، جیکب آباد، کشمور کندھ کوٹ، شکارپور، خیرپور، گھوٹکی، دادو، بدین، ٹھٹھہ اور تمام اضلاع۔',
      trendingTitle: 'مقبول آسامیاں',
      deadlinesTitle: 'قریبی آخری تاریخیں',
      expiredTitle: 'حال ہی میں ختم ہونے والی نوکریاں',
      guidanceTitle: 'کیریئر رہنمائی اور جعلی اشتہارات سے بچاؤ',
      alertsTitle: 'روزانہ تصدیق شدہ جاب الرٹس',
      alertsDesc: 'اپنے ضلع اور پسندیدہ شعبے کے مطابق تصدیق شدہ نوکریوں کی اطلاع پائیں۔',
      subscribeBtn: 'الرٹس سبسکرائب کریں',
    },
    jobCard: {
      viewDetails: 'تفصیلات دیکھیں',
      verifiedLabel: 'سرکاری ذریعہ سے تصدیق شدہ',
      expiredLabel: 'مدت ختم',
      qualification: 'تعلیمی قابلیت',
      deadline: 'آخری تاریخ',
    },
    community: {
      whatsappBtn: 'واٹس ایپ رابطہ',
      whatsappTitle: 'سندھ جابز واٹس ایپ پر رابطہ کریں',
      facebookLabel: 'فیس بک پیج',
      callLabel: 'براہ راست رابطہ',
    },
    search: {
      placeholder: 'نوکری یا محکمہ تلاش کریں...',
      ariaLabel: 'نوکریاں اور محکمے تلاش کریں',
      jobsGroup: 'ملتے جلتے عہدے',
      deptsGroup: 'متعلقہ محکمے',
      noResults: 'کوئی متعلقہ نوکری یا محکمہ نہیں ملا۔',
      viewAllPrefix: 'تمام نتائج دیکھیں:',
      searching: 'تلاش جاری ہے...',
      activeCount: 'موجودہ',
      clear: 'تلاش صاف کریں',
    },
  },
};

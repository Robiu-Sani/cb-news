export interface InitialCategory {
  seedKey: string;
  name: string;
  nameBn: string;
  slug: string;
  parentSeedKey?: string;
  order: number;
}

interface RootCategoryInput {
  name: string;
  nameBn: string;
  slug: string;
  children: readonly (readonly [name: string, nameBn: string])[];
}

const rootCategories: RootCategoryInput[] = [
  { name: "Front Page", nameBn: "প্রচ্ছদ", slug: "front-page", children: [] },
  { name: "Latest", nameBn: "সর্বশেষ", slug: "latest", children: [] },
  {
    name: "Politics",
    nameBn: "রাজনীতি",
    slug: "politics",
    children: [
      ["Bangladesh", "বাংলাদেশ"],
      ["Capital", "রাজধানী"],
      ["Districts", "জেলা"],
      ["Coronavirus", "করোনাভাইরাস"],
      ["Environment", "পরিবেশ"],
      ["Crime", "অপরাধ"],
      ["World", "বিশ্ব"],
      ["Iran War", "ইরান যুদ্ধ"],
      ["India", "ভারত"],
      ["Pakistan", "পাকিস্তান"],
      ["China", "চীন"],
      ["Middle East", "মধ্যপ্রাচ্য"],
      ["United States", "যুক্তরাষ্ট্র"],
      ["Asia", "এশিয়া"],
      ["Europe", "ইউরোপ"],
      ["Africa", "আফ্রিকা"],
      ["Latin America", "লাতিন আমেরিকা"],
    ],
  },
  {
    name: "Opinion",
    nameBn: "মতামত",
    slug: "opinion",
    children: [
      ["Editorial", "সম্পাদকীয়"],
      ["Column", "কলাম"],
      ["Interview", "সাক্ষাৎকার"],
      ["In Memoriam", "স্মরণ"],
      ["Response", "প্রতিক্রিয়া"],
      ["Letters", "চিঠি"],
    ],
  },
  {
    name: "Business",
    nameBn: "বাণিজ্য",
    slug: "business",
    children: [
      ["Stock Market", "শেয়ারবাজার"],
      ["Banking", "ব্যাংক"],
      ["Industry", "শিল্প"],
      ["Economy", "অর্থনীতি"],
      ["Global Trade", "বিশ্ববাণিজ্য"],
      ["Analysis", "বিশ্লেষণ"],
      ["Your Money", "আপনার টাকা"],
      ["Entrepreneurs", "উদ্যোক্তা"],
      ["Corporate News", "করপোরেট সংবাদ"],
      ["Budget 2026-27", "বাজেট ২০২৬–২৭"],
      ["Marketplace", "হাটবাজার"],
    ],
  },
  {
    name: "Entertainment",
    nameBn: "বিনোদন",
    slug: "entertainment",
    children: [
      ["Television", "টেলিভিশন"],
      ["OTT", "ওটিটি"],
      ["Dhallywood", "ঢালিউড"],
      ["Tollywood", "টালিউড"],
      ["Bollywood", "বলিউড"],
      ["Hollywood", "হলিউড"],
      ["World Cinema", "বিশ্ব চলচ্চিত্র"],
      ["Music", "গান"],
      ["Drama", "নাটক"],
      ["Conversation", "আলাপন"],
    ],
  },
  {
    name: "Lifestyle",
    nameBn: "জীবনযাপন",
    slug: "lifestyle",
    children: [
      ["Travel", "ভ্রমণ"],
      ["Relationships", "সম্পর্ক"],
      ["Wellness", "সুস্থতা"],
      ["Horoscope", "রাশি"],
      ["Fashion", "ফ্যাশন"],
      ["Style", "স্টাইল"],
      ["Beauty", "রূপচর্চা"],
      ["Home Decor", "গৃহসজ্জা"],
      ["Food", "রসনা"],
      ["Shopping", "কেনাকাটা"],
    ],
  },
  {
    name: "Jobs",
    nameBn: "চাকরি",
    slug: "jobs",
    children: [
      ["News", "খবর"],
      ["Recruitment", "নিয়োগ"],
      ["Advice", "পরামর্শ"],
      ["Interview", "সাক্ষাৎকার"],
    ],
  },
  {
    name: "Sports",
    nameBn: "খেলা",
    slug: "sports",
    children: [
      ["Cricket", "ক্রিকেট"],
      ["Football", "ফুটবল"],
      ["Tennis", "টেনিস"],
      ["Other Sports", "অন্য খেলা"],
      ["Interview", "সাক্ষাৎকার"],
      ["Photo Feature", "ফটো ফিচার"],
      ["Quiz", "কুইজ"],
      ["Seven Colors", "সাত রং"],
      ["Video", "ভিডিও"],
      ["Today's Games", "আজকের খেলা"],
    ],
  },
  {
    name: "Industry",
    nameBn: "শিল্প",
    slug: "industry",
    children: [
      ["Manufacturing", "উৎপাদন"],
      ["Garments and Textiles", "তৈরি পোশাক ও বস্ত্র"],
      ["Energy", "জ্বালানি"],
      ["Power", "বিদ্যুৎ"],
      ["Construction", "নির্মাণ"],
      ["Infrastructure", "অবকাঠামো"],
      ["Agriculture", "কৃষি"],
      ["Pharmaceuticals", "ঔষধশিল্প"],
      ["Banking", "ব্যাংকিং"],
      ["Technology Industry", "প্রযুক্তি শিল্প"],
      ["Import and Export", "আমদানি ও রপ্তানি"],
      ["Supply Chain", "সরবরাহ শৃঙ্খল"],
      ["Logistics", "পরিবহন ও লজিস্টিকস"],
      ["SME", "ক্ষুদ্র ও মাঝারি শিল্প"],
      ["Corporate News", "করপোরেট সংবাদ"],
      ["International Trade", "আন্তর্জাতিক বাণিজ্য"],
      ["Business Analysis", "ব্যবসা বিশ্লেষণ"],
      ["Industrial Announcements", "শিল্প ঘোষণা"],
    ],
  },
  {
    name: "Technology",
    nameBn: "প্রযুক্তি",
    slug: "technology",
    children: [
      ["Gadgets", "গ্যাজেট"],
      ["Tips", "টিপস"],
      ["Science", "বিজ্ঞান"],
      ["Automobiles", "অটোমোবাইল"],
      ["Cyber World", "সাইবার–জগৎ"],
      ["Freelancing", "ফ্রিল্যান্সিং"],
      ["AI", "এআই"],
      ["Quiz", "কুইজ"],
    ],
  },
  {
    name: "Education",
    nameBn: "শিক্ষা",
    slug: "education",
    children: [
      ["Admissions", "ভর্তি"],
      ["Examinations", "পরীক্ষা"],
      ["Scholarships", "বৃত্তি"],
      ["Study", "পড়াশোনা"],
      ["Higher Education", "উচ্চশিক্ষা"],
      ["Campus", "ক্যাম্পাস"],
      ["Math School", "গণিত ইশকুল"],
    ],
  },
  {
    name: "Religion",
    nameBn: "ধর্ম",
    slug: "religion",
    children: [
      ["Islam", "ইসলাম"],
      ["Hinduism", "সনাতন"],
      ["Buddhism", "বৌদ্ধ"],
      ["Christianity", "খ্রিষ্টান"],
    ],
  },
  {
    name: "Others",
    nameBn: "অন্যান্য",
    slug: "others",
    children: [
      ["Poetry", "কবিতা"],
      ["Stories", "গল্প"],
      ["Articles", "নিবন্ধ"],
      ["Books", "বইপত্র"],
      ["Arts", "শিল্পকলা"],
      ["Interview", "সাক্ষাৎকার"],
      ["Travel", "ভ্রমণ"],
      ["Translation", "অনুবাদ"],
      ["Free Verse", "মুক্ত গদ্য"],
      ["Children and Teens", "শিশু-কিশোর"],
    ],
  },
  {
    name: "More",
    nameBn: "আরও",
    slug: "more",
    children: [
      ["Roundtable", "গোলটেবিল"],
      ["Special Issue", "বিশেষ সংখ্যা"],
      ["Online Poll", "অনলাইন ভোট"],
      ["Anniversary", "প্রতিষ্ঠাবার্ষিকী"],
      ["Pause", "একটু থামুন"],
      ["Games", "গেমস"],
    ],
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const initialCategories: InitialCategory[] = rootCategories.flatMap(
  (root, rootIndex) => {
    const rootSeedKey = `root:${root.slug}`;
    const rootEntry: InitialCategory = {
      seedKey: rootSeedKey,
      name: root.name,
      nameBn: root.nameBn,
      slug: root.slug,
      order: rootIndex,
    };

    return [
      rootEntry,
      ...root.children.map(([name, nameBn], childIndex) => {
        const childSlug = slugify(name);
        return {
          seedKey: `${root.slug}:${childSlug}`,
          name,
          nameBn,
          slug: `${root.slug}-${childSlug}`,
          parentSeedKey: rootSeedKey,
          order: childIndex,
        };
      }),
    ];
  },
);

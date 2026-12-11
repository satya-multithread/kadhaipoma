import { COMPANY, orTbd } from './company';

/**
 * The text of the policy pages (app/settings/legal.tsx) and the Safety centre (app/safety.tsx), written for
 * Kadhaipoma as it works today (founder, 2026-12-11): Hindu Tamil families, families on one profile, photos and
 * numbers held back until an invite is accepted, screenshots blocked, conversations only after acceptance, Kalyana
 * Virunthu, porutham reports. Free to use; paid porutham reports; paid plans only "when offered".
 *
 * First drafts in plain English, to be reviewed by a lawyer before launch. English only for now; the Tamil version
 * comes with the Tamil review.
 */

export type LegalBlock = string | { bullets: string[] } | { rows: [string, string][] };

export interface LegalSection {
  heading: string;
  body: LegalBlock[];
}

export interface LegalDoc {
  title: string;
  /** Shown under the title, e.g. "Last updated …". */
  meta?: string;
  intro?: string;
  sections: LegalSection[];
}

export type LegalPage = 'privacy' | 'terms' | 'grievance' | 'refunds' | 'child-safety';

const C = COMPANY;
const company = `${C.legalName}${C.cin ? ` (CIN ${C.cin})` : ''}, registered office: ${orTbd(C.registeredOffice)}`;
const support = `Email ${orTbd(C.supportEmail)} · Phone ${orTbd(C.supportPhone)} · ${C.supportHours}`;
const grievance: [string, string][] = [
  ['Grievance Officer', orTbd(C.grievanceOfficer)],
  ['Email', orTbd(C.grievanceEmail)],
  ['Phone', orTbd(C.grievancePhone)],
  ['Hours', C.supportHours],
  ['Address', `${C.legalName}, ${orTbd(C.registeredOffice)}`],
];
const updated = `Last updated: ${C.policiesUpdated}`;

const privacy: LegalDoc = {
  title: 'Privacy policy',
  meta: updated,
  intro: `Kadhaipoma is a matrimony service for Hindu Tamil families, run by ${company}. This policy explains what we collect, why, who can see it, how long we keep it and your rights under India's Digital Personal Data Protection Act 2023 and its Rules. We do not sell your data, ever.`,
  sections: [
    {
      heading: 'Who this covers',
      body: [
        'Everyone who uses Kadhaipoma: the bride or groom (the "candidate"), parents and family members who create or help run a profile, friends and well-wishers they invite, and visitors.',
        'When a parent creates a profile, they confirm the bride or groom knows and agrees. When the bride or groom joins, the profile becomes theirs.',
      ],
    },
    {
      heading: 'Age',
      body: [
        'Kadhaipoma is only for people of legal marriageable age in India: 18 or over for women, 21 or over for men. We do not knowingly collect data about anyone younger, and we delete it and close the account if we find it.',
      ],
    },
    {
      heading: 'What we collect',
      body: [
        {
          bullets: [
            'Account: name, mobile number or email, who you are to the profile (bride, groom, mother, father, sibling, relative, friend).',
            'Profile: gender, date of birth, height, marital status, religion, community and sub-community, mother tongue, where you live, education, work, income range, diet, interests, a few lines about yourself, family details, family location and financial status, and photos.',
            'Horoscope: date, time and place of birth, and the rasi, nakshatram and chart worked out from them, used for porutham and horoscope reports.',
            'Partner preferences and the filters you set.',
            'Invites, answers, shortlists, suggestions from family, and conversations with families whose invite was accepted.',
            "Parents' contact numbers you add for other families.",
            'Kalyana Virunthu: wedding invitations you scan and the events you join. The invitation is read only to find the event; it is never shown to others.',
            'Verification, when it is available: the checks a licensed verification partner makes. Verification documents are never shown to other families.',
            'Payments for porutham reports: a receipt from our payment partner. We never see or store your card or UPI details.',
            'Device and usage: phone model, app version, approximate location from your network, crash reports and how the app is used.',
          ],
        },
      ],
    },
    {
      heading: 'Sensitive details',
      body: [
        'Religion, community, horoscope, photos, income and family details are sensitive. We collect them only because Tamil families match on them, only with your consent, and you can leave optional fields empty.',
      ],
    },
    {
      heading: 'How we use it',
      body: [
        {
          bullets: [
            'To build your profile and suggest matches, with porutham scores.',
            'To let your family run the profile together, each as their role allows.',
            'To send and answer invites, and to open a conversation once an invite is accepted.',
            'To show you to other guests of a wedding, only when you join that event.',
            'To prepare the porutham reports you ask for.',
            'To keep out fake profiles, brokers and misuse.',
            'To send OTPs, alerts and support replies.',
            'To improve the app using combined data that does not identify anyone.',
            'To meet our legal duties.',
          ],
        },
        'We rely on your consent. You can withdraw it at any time in Settings or by writing to us; some features may then stop working.',
      ],
    },
    {
      heading: 'Who can see what',
      body: [
        {
          bullets: [
            'Other families see your profile as your settings allow. You choose whether your photos show to everyone or only after you accept an invite.',
            "Parents' numbers show only their last two digits until an invite between your families is accepted.",
            'Screenshots and screen recording are blocked inside the app.',
            'Conversations open only after an invite is accepted, and only the two families (not friends or well-wishers) can read them.',
            'When you answer "Not now", the other family is never notified.',
            'Family members on your profile see it, its matches and shortlists, as their role allows. Friends and well-wishers can only suggest.',
            'At Kalyana Virunthu, only guests of the same wedding who have also joined it can see you.',
          ],
        },
      ],
    },
    {
      heading: 'Who we share it with',
      body: [
        'We do not sell personal data and we do not share profiles with other matrimony services or marriage bureaus. We share data only with:',
        {
          bullets: [
            'Service providers who work for us under contract: hosting and database, OTP and email delivery, horoscope calculation, reading invitations, verification, payments and crash reporting.',
            'Authorities, when the law, a court or the police require it, or to protect someone’s safety.',
            'A successor, if the company is merged or sold, under this same policy.',
          ],
        },
      ],
    },
    {
      heading: 'Where it is stored',
      body: [
        'Our database is in India (Mumbai). A few providers, such as email delivery, may process data outside India; they are bound by contract to protect it, and we follow any government restrictions on transfers.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'While your account is active. When you delete your account in Settings, your profile disappears from Kadhaipoma at once, and we delete or anonymise your data within 90 days, except records the law requires us to keep (such as payment records, or records needed for a complaint or police matter).',
      ],
    },
    {
      heading: 'Security',
      body: [
        'Encryption in transit, server-side access rules for every table, private photo storage, blocked screenshots and regular reviews. No system is perfectly secure: if a breach affects you, we will tell you and the Data Protection Board as the law requires.',
      ],
    },
    {
      heading: 'Your rights',
      body: [
        {
          bullets: [
            'See a summary of your data and who we shared it with.',
            'Correct or update it (most of it in Edit profile).',
            'Delete your account and data (Settings → Delete account).',
            'Withdraw consent.',
            'Name someone to act for you if you cannot.',
            'Complain to our Grievance Officer, and then to the Data Protection Board of India.',
          ],
        },
        `Write to ${orTbd(C.privacyEmail || C.grievanceEmail)}. We reply within the time the law allows.`,
      ],
    },
    {
      heading: 'Automated matching',
      body: [
        'Matches are ranked and porutham is calculated automatically. A person reviews any decision to suspend an account, and you can ask us to review an automated decision.',
      ],
    },
    { heading: 'Grievance Officer', body: [{ rows: grievance }] },
    {
      heading: 'Changes',
      body: [
        'We will tell you in the app before an important change takes effect. The date at the top shows the latest version.',
      ],
    },
  ],
};

const terms: LegalDoc = {
  title: 'Terms & conditions',
  meta: updated,
  intro: `These terms are an agreement between you and ${C.legalName}, which runs Kadhaipoma. By creating an account you accept them and our Privacy policy. This is an electronic record under the Information Technology Act 2000 and needs no signature.`,
  sections: [
    {
      heading: 'What Kadhaipoma is',
      body: [
        'Kadhaipoma helps Hindu Tamil families find a life partner, with families taking part together. It is for marriage only: not a dating app and not a marriage bureau.',
        'Kadhaipoma is an intermediary. Families write their own profiles; we do not check every detail and we cannot promise a match or a marriage.',
      ],
    },
    {
      heading: 'Who can join',
      body: [
        {
          bullets: [
            'The bride or groom must be of legal marriageable age in India (18 or over for women, 21 or over for men) and legally free to marry.',
            'A parent or family member creating a profile must be an adult and have the bride or groom’s permission.',
            'One profile per bride or groom.',
            'Marriage bureaus, brokers and agencies may not use Kadhaipoma.',
          ],
        },
      ],
    },
    {
      heading: 'Your account',
      body: [
        'Keep your OTPs private; you are responsible for what happens in your account. Tell us at once if you think someone else has used it.',
      ],
    },
    {
      heading: 'Family roles',
      body: [
        'A parent can run a profile for a bride or groom who is not on the app. Once the bride or groom joins, the profile is theirs. Family members can browse, shortlist and suggest; who may send and answer invites is shown in the app. Friends and well-wishers can suggest matches only. Anyone can be removed from a profile at any time.',
      ],
    },
    {
      heading: 'What you must not do',
      body: [
        {
          bullets: [
            'Give false details, use someone else’s photo or pretend to be someone else.',
            'Create a profile for someone without their consent.',
            'Ask for money, gifts, bank details or OTPs, or promote any business or scheme.',
            'Harass, threaten or keep contacting a family that has said "Not now".',
            'Post sexual, violent, hateful or illegal content, or anything involving a minor.',
            'Copy, record or share another family’s photos, numbers, horoscope or messages outside Kadhaipoma.',
            'Use bots or scrapers, or try to get around our security, including the screenshot block.',
            'Ask for or offer dowry. Dowry is illegal under the Dowry Prohibition Act 1961.',
          ],
        },
      ],
    },
    {
      heading: 'Your content',
      body: [
        'You own what you post. You allow us to store, show and adapt it (for example resize photos or translate text) only to run Kadhaipoma. We may remove content that breaks these terms or the law, and may ask for proof of details you give.',
      ],
    },
    {
      heading: 'Verification',
      body: [
        'A verified tick means the bride or groom passed the checks described in the app. It does not vouch for their character or claims. Always make your own enquiries before a marriage.',
      ],
    },
    {
      heading: 'Horoscope and porutham',
      body: [
        'Porutham scores and horoscope reports are worked out from the birth details given, following traditional methods. They are for guidance; please consult your family astrologer for a final decision.',
      ],
    },
    {
      heading: 'Payments',
      body: [
        'Kadhaipoma is free to join, browse, send and answer invites, and talk once an invite is accepted. Porutham reports are paid; the price is shown before you pay. Paid plans, when offered, will show what they include and their price before you pay. See Payments & refunds.',
      ],
    },
    {
      heading: 'Suspension and closing',
      body: [
        'You can delete your account at any time in Settings. We may warn, limit, suspend or close an account that breaks these terms or the law, or puts others at risk, and will tell you why unless the law prevents it. You can appeal to our Grievance Officer.',
      ],
    },
    {
      heading: 'Meeting families',
      body: [
        'You are responsible for your own conversations and meetings. Follow the Safety centre: involve your family, meet in public, and never send money.',
      ],
    },
    {
      heading: 'Our responsibility',
      body: [
        'Kadhaipoma is provided as it is. We are not responsible for what members say or do, on or off Kadhaipoma. Where the law allows, our total liability to you is limited to what you paid us in the 12 months before the claim.',
      ],
    },
    {
      heading: 'Messages from us',
      body: [
        'You agree to receive OTPs, alerts and service messages by SMS, WhatsApp, email and notifications. You can turn off alerts in Settings.',
      ],
    },
    {
      heading: 'Our name and content',
      body: [`The Kadhaipoma name, logo, app, design and reports belong to ${C.legalName}.`],
    },
    {
      heading: 'Law and disputes',
      body: [
        `Indian law applies. Please contact our Grievance Officer first. Courts in ${C.courtsCity} have exclusive jurisdiction.`,
      ],
    },
    {
      heading: 'Changes',
      body: [
        'We will tell you in the app before an important change. Continuing to use Kadhaipoma means you accept it.',
      ],
    },
    { heading: 'Contact', body: [company, support] },
  ],
};

const grievancePage: LegalDoc = {
  title: 'Grievance & escalation',
  meta: updated,
  intro: 'If something is wrong, tell us. Here is who to contact and how a complaint moves up.',
  sections: [
    { heading: 'Grievance Officer', body: [{ rows: grievance }] },
    {
      heading: 'How a complaint moves',
      body: [
        {
          bullets: [
            `Write to support: ${support}. Most issues are solved here.`,
            'Not satisfied? Write to the Grievance Officer. We acknowledge within 24 hours and resolve within 15 days. Complaints about intimate images or impersonation are acted on within 24 hours.',
            'Still not satisfied with a decision about content or your account? Appeal to the Government’s Grievance Appellate Committee at gac.gov.in within 30 days.',
            'For your personal data, you can approach the Data Protection Board of India after using our process.',
          ],
        },
      ],
    },
    {
      heading: 'For a crime',
      body: [
        'Fraud, threats or blackmail: report at cybercrime.gov.in or call 1930, and tell us too, so we can block the account and keep the evidence.',
      ],
    },
    {
      heading: 'What to include',
      body: [
        'Your registered mobile number or email, the name on the profile involved, what happened and when, and any details that help.',
      ],
    },
  ],
};

const refunds: LegalDoc = {
  title: 'Payments & refunds',
  meta: updated,
  sections: [
    {
      heading: 'What is free',
      body: [
        'Joining, building your profile, matches, shortlists, sending and answering invites, conversations after acceptance, and Kalyana Virunthu.',
      ],
    },
    {
      heading: 'What is paid',
      body: [
        'Porutham reports. The price is shown before you pay, by UPI or card through our payment partner. We never see or store your card or UPI details. Reports you buy stay in Settings → My purchases.',
        'Paid plans, when offered, will show their price, what they include and how long they last before you pay.',
      ],
    },
    {
      heading: 'Refunds',
      body: [
        'If a payment was taken but the report was not made, or you were charged twice, write to support within 7 days and we refund the full amount to the same account within 7 working days of confirming it.',
        'A report that was made and delivered cannot be refunded, because it is prepared for you at once.',
      ],
    },
    { heading: 'Contact', body: [support] },
  ],
};

const childSafety: LegalDoc = {
  title: 'Child safety policy',
  meta: updated,
  intro: 'Kadhaipoma has zero tolerance for child sexual abuse and exploitation, and for child marriage.',
  sections: [
    {
      heading: 'Adults only',
      body: [
        'Only women aged 18 or over and men aged 21 or over may have a profile. We may ask for proof of age at any time and close any account that belongs to someone under age.',
      ],
    },
    {
      heading: 'What is banned',
      body: [
        'Any content that sexualises a minor, any contact with a minor for sexual purposes, grooming, arranging the marriage of a minor, or sharing details that could identify or locate a child.',
      ],
    },
    {
      heading: 'How we enforce it',
      body: [
        'Reported photos and messages are reviewed by a person. Offending content is removed, the account is closed, and we report it to the authorities.',
      ],
    },
    {
      heading: 'Working with the law',
      body: ['We cooperate with Indian law enforcement and the National Commission for Protection of Child Rights.'],
    },
    {
      heading: 'Report it',
      body: [
        `Write to ${orTbd(C.childSafetyContact || C.grievanceEmail)}. You can also report at cybercrime.gov.in or call 1098 (Childline).`,
      ],
    },
  ],
};

export const LEGAL: Record<LegalPage, LegalDoc> = {
  privacy,
  terms,
  grievance: grievancePage,
  refunds,
  'child-safety': childSafety,
};

/** Safety centre: first why Kadhaipoma is safer, then tips, then who to call. */
export const WHY_SAFER: { icon: string; title: string; text: string }[] = [
  {
    icon: 'people-outline',
    title: 'Families, not strangers',
    text: 'Parents and family take part on the same profile, so every conversation has a family behind it.',
  },
  {
    icon: 'image-outline',
    title: 'Your photos, your choice',
    text: 'Show photos to everyone, or only to families whose invite you accept.',
  },
  {
    icon: 'phone-portrait-outline',
    title: 'No screenshots',
    text: 'Screenshots and screen recording are blocked inside Kadhaipoma, so photos and details can’t be copied.',
  },
  {
    icon: 'call-outline',
    title: 'Numbers stay hidden',
    text: 'Parents’ numbers show only their last two digits until both families accept.',
  },
  {
    icon: 'chatbubbles-outline',
    title: 'Talk only after yes',
    text: 'A conversation opens only after an invite is accepted. No one can message you out of the blue.',
  },
  {
    icon: 'heart-dislike-outline',
    title: '“Not now” stays private',
    text: 'A family is never told when you say “Not now”, and “Don’t show” hides a profile from you quietly.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Verified profiles',
    text: 'A blue tick will show the bride or groom’s identity was checked by a licensed verification partner (opening soon).',
  },
  {
    icon: 'ban-outline',
    title: 'No brokers, no data selling',
    text: 'Marriage bureaus and brokers are not allowed, and we never sell or share your profile.',
  },
];

export const SAFETY_TIPS: { title: string; text: string }[] = [
  {
    title: 'Check before you trust',
    text: 'Ask questions, talk on a video call, and let your family speak to theirs before you meet.',
  },
  {
    title: 'Keep it in Kadhaipoma',
    text: 'Talk here until you are comfortable. Share your own number only when you choose.',
  },
  {
    title: 'Never send money',
    text: 'No genuine family will ask for money, gifts, bank details or OTPs, whatever the reason.',
  },
  {
    title: 'Meet in public, tell your family',
    text: 'For a first meeting, choose a public place, go with family if you like, and tell someone where you are.',
  },
  { title: 'Go at your own pace', text: 'It is fine to say “Not now” or stop talking at any time.' },
  { title: 'Tell us', text: 'If anything feels wrong, write to us. We look at every message.' },
];

export const HELPLINES: [string, string][] = [
  ['Cyber-crime helpline', '1930'],
  ['Cyber-crime reporting', 'cybercrime.gov.in'],
  ['Women’s helpline', '181'],
  ['Police emergency', '112'],
  ['Childline', '1098'],
];

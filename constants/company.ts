/**
 * The company behind Kadhaipoma, as shown on the legal, help and safety pages. One place to fill in.
 * TODO(founder): an empty value shows as "to be added before launch" on those pages. Fill these in before launch:
 * CIN, registered office, the Grievance Officer's name / email / phone, and the support email / phone.
 */
export const COMPANY = {
  brand: 'Kadhaipoma',
  legalName: 'Paramountcy Growth Innovation Private Limited',
  cin: '',
  registeredOffice: '',
  /** Courts with jurisdiction over disputes (founder to confirm). */
  courtsCity: 'Chennai',
  supportEmail: '',
  supportPhone: '',
  supportHours: 'Monday to Saturday, 10 am to 7 pm IST',
  grievanceOfficer: '',
  grievanceEmail: '',
  grievancePhone: '',
  privacyEmail: '',
  childSafetyContact: '',
  /** When the policy text below was last changed. */
  policiesUpdated: '11 December 2026',
};

/** What an unfilled company detail reads as on the pages. */
export const TO_BE_ADDED = 'to be added before launch';

export const orTbd = (v: string) => v || TO_BE_ADDED;

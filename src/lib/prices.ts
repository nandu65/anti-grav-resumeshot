/**
 * What each bundle costs and includes, as shown on the site. The server sets the real amounts and
 * limits: razorpay-create-order, _shared/proPlan.ts, the AI functions and the bundles migration.
 */
export const RESUME_PRICE = "₹49";
export const PRO_PRICE = "₹149";
export const PACK_PRICE = "₹349";
/** 3 x ₹149 less ₹349. */
export const PACK_SAVING = "₹98";

export const RESUME_CHECKS = 3;
/** AI polishes every 30 days with the ₹49 resume. */
export const RESUME_POLISHES = 30;
/** Different names on downloaded resumes, every 30 days. */
export const PRO_NAMES = 3;
export const PRO_POLISHES = 100;
export const PRO_CHECKS = 50;
export const PRO_LETTERS = 30;
export const PRO_SKILL_GAPS = 30;
export const PRO_BRIEFS = 15;
export const FREE_TRACKED_JOBS = 5;

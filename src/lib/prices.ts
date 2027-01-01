/**
 * What each bundle costs and includes, as shown on the site. The server sets the real amounts and
 * limits: razorpay-create-order, _shared/proPlan.ts, the AI functions and the max_plan migration.
 */
export const RESUME_PRICE = "₹49";
export const PRO_PRICE = "₹149";
export const PACK_PRICE = "₹349";
/** 3 x ₹149 less ₹349. */
export const PACK_SAVING = "₹98";
export const MAX_PRICE = "₹249";
export const MAX_PACK_PRICE = "₹599";
/** 3 x ₹249 less ₹599. */
export const MAX_PACK_SAVING = "₹148";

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
export const MAX_NAMES = 10;
export const MAX_POLISHES = 200;
export const MAX_CHECKS = 100;
export const MAX_LETTERS = 60;
export const MAX_SKILL_GAPS = 60;
export const MAX_BRIEFS = 30;
export const FREE_TRACKED_JOBS = 20;

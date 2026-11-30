export const SCORING_CONFIG_VERSION = "2.0.0";

export const SCORE_A_WEIGHTS = {
  mandatoryRequirements: 40,
  preferredRequirements: 15,
  relevantExperience: 20,
  responsibilityAlignment: 10,
  educationAndCerts: 10,
  explicitEligibility: 5,
} as const;

export const SCORE_B_WEIGHTS = {
  textExtractionAndIntegrity: 30,
  readingOrderAndLayout: 20,
  sectionRecognition: 20,
  contactExtraction: 15,
  dateExtractionAndConsistency: 15,
} as const;

export const SCORE_C_WEIGHTS = {
  achievementQuality: 30,
  actionVerbStrength: 20,
  clarityAndReadability: 20,
  evidenceConsistency: 15,
  careerLevelAppropriateness: 15,
} as const;

import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

// User profile for candidate skills and experience tracking
export const userProfiles = pgTable("user_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  // Basic profile information
  fullName: text("full_name"),
  email: text("email"),
  phone: text("phone"),
  location: text("location"),
  // Skills and experience
  skills: jsonb("skills"), // Array of {skill: string, level: 'beginner'|'intermediate'|'advanced'|'expert', yearsExperience: number}
  workExperience: jsonb("work_experience"), // Array of {company, position, duration, description, technologies}
  education: jsonb("education"), // Array of {institution, degree, field, graduationYear}
  certifications: jsonb("certifications"), // Array of {name, issuer, date, expirationDate}
  // Job preferences
  preferredRoles: jsonb("preferred_roles"), // Array of preferred job titles/types
  preferredLocations: jsonb("preferred_locations"), // Array of preferred work locations
  preferredWorkType: text("preferred_work_type"), // remote, hybrid, onsite, any
  salaryExpectation: text("salary_expectation"),
  // Profile metadata
  profileCompleteness: text("profile_completeness").default("0"), // 0-100 percentage
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Job requirements extracted from job descriptions
export const jobRequirements = pgTable("job_requirements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").references(() => jobDescriptions.id),
  // Extracted requirements
  requiredSkills: jsonb("required_skills"), // Array of {skill: string, importance: 'required'|'preferred'|'nice-to-have'}
  experienceLevel: text("experience_level"), // entry, mid, senior, lead, executive
  minimumExperience: text("minimum_experience"), // years of experience required
  educationRequirements: jsonb("education_requirements"), // Array of education requirements
  certificationRequirements: jsonb("certification_requirements"), // Array of required certifications
  // Metadata
  extractionConfidence: text("extraction_confidence"), // AI confidence in requirement extraction
  extractedAt: timestamp("extracted_at").defaultNow().notNull(),
});

// User-job compatibility scores
export const jobCompatibilityScores = pgTable("job_compatibility_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  jobId: varchar("job_id").references(() => jobDescriptions.id),
  // Compatibility scores
  overallScore: text("overall_score"), // 0-100 overall compatibility
  skillsScore: text("skills_score"), // 0-100 skills match score
  experienceScore: text("experience_score"), // 0-100 experience match score
  educationScore: text("education_score"), // 0-100 education match score
  locationScore: text("location_score"), // 0-100 location preference match
  // Detailed analysis
  matchingSkills: jsonb("matching_skills"), // Array of skills that match
  missingSkills: jsonb("missing_skills"), // Array of skills user lacks
  recommendations: jsonb("recommendations"), // Array of improvement suggestions
  // Metadata
  analysisDate: timestamp("analysis_date").defaultNow().notNull(),
  analysisVersion: text("analysis_version").default("1.0"), // Algorithm version for tracking
});

export const jobDescriptions = pgTable("job_descriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rawDescription: text("raw_description").notNull(),
  company: text("company"),
  position: text("position"),
  location: text("location"),
  workType: text("work_type"), // remote, hybrid, onsite
  datePosted: text("date_posted"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  contactOther: text("contact_other"),
  aiConfidence: text("ai_confidence"),
  extractedData: jsonb("extracted_data"), // store full AI response
  // Job application tracking
  applicationStatus: text("application_status").default("not_applied"), // not_applied, applied, interviewing, offer, rejected, withdrawn
  applicationDate: text("application_date"), // when application was submitted
  applicationDeadline: text("application_deadline"), // application deadline if known
  applicationNotes: text("application_notes"), // user notes about the application
  // Ghost job scoring rubric
  ghostJobScore: text("ghost_job_score"), // overall ghost job likelihood score (0-100)
  ghostJobFlags: jsonb("ghost_job_flags"), // specific red flags detected
  ghostJobNotes: text("ghost_job_notes"), // user notes about ghost job indicators
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertJobDescriptionSchema = createInsertSchema(jobDescriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const createJobDescriptionSchema = insertJobDescriptionSchema.pick({
  rawDescription: true,
});

// User profile schemas
export const insertUserProfileSchema = createInsertSchema(userProfiles).omit({
  id: true,
  profileCompleteness: true,
  lastUpdated: true,
  createdAt: true,
});

export const updateUserProfileSchema = insertUserProfileSchema.partial();

// Job requirements schemas
export const insertJobRequirementsSchema = createInsertSchema(jobRequirements).omit({
  id: true,
  extractedAt: true,
});

// Job compatibility schemas
export const insertJobCompatibilitySchema = createInsertSchema(jobCompatibilityScores).omit({
  id: true,
  analysisDate: true,
  analysisVersion: true,
});

// Type definitions
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type JobDescription = typeof jobDescriptions.$inferSelect;
export type InsertJobDescription = z.infer<typeof insertJobDescriptionSchema>;
export type CreateJobDescription = z.infer<typeof createJobDescriptionSchema>;

export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UpdateUserProfile = z.infer<typeof updateUserProfileSchema>;

export type JobRequirements = typeof jobRequirements.$inferSelect;
export type InsertJobRequirements = z.infer<typeof insertJobRequirementsSchema>;

export type JobCompatibilityScore = typeof jobCompatibilityScores.$inferSelect;
export type InsertJobCompatibility = z.infer<typeof insertJobCompatibilitySchema>;

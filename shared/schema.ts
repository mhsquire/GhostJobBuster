import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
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

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type JobDescription = typeof jobDescriptions.$inferSelect;
export type InsertJobDescription = z.infer<typeof insertJobDescriptionSchema>;
export type CreateJobDescription = z.infer<typeof createJobDescriptionSchema>;

import { 
  jobDescriptions, 
  userProfiles,
  jobRequirements,
  jobCompatibilityScores,
  type JobDescription, 
  type InsertJobDescription,
  type UserProfile,
  type InsertUserProfile,
  type UpdateUserProfile,
  type JobRequirements,
  type InsertJobRequirements,
  type JobCompatibilityScore,
  type InsertJobCompatibility
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, ilike, or, and } from "drizzle-orm";

// Text similarity utility using Jaccard similarity
function calculateTextSimilarity(text1: string, text2: string): number {
  // Normalize and tokenize text
  const normalize = (text: string) => 
    text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2); // Remove short words
  
  const words1 = new Set(normalize(text1));
  const words2 = new Set(normalize(text2));
  
  // Calculate Jaccard similarity: intersection / union
  const intersection = new Set(Array.from(words1).filter(word => words2.has(word)));
  const union = new Set([...Array.from(words1), ...Array.from(words2)]);
  
  return union.size === 0 ? 0 : intersection.size / union.size;
}

export interface IStorage {
  // Job description operations
  createJobDescription(jobData: InsertJobDescription): Promise<JobDescription>;
  getJobDescription(id: string): Promise<JobDescription | undefined>;
  getAllJobDescriptions(): Promise<JobDescription[]>;
  searchJobDescriptions(query: string): Promise<JobDescription[]>;
  updateJobDescription(id: string, jobData: Partial<InsertJobDescription>): Promise<JobDescription>;
  deleteJobDescription(id: string): Promise<void>;
  findPotentialDuplicates(company: string | null, position: string | null, rawDescription: string): Promise<JobDescription[]>;
  
  // User profile operations
  createUserProfile(profileData: InsertUserProfile): Promise<UserProfile>;
  getUserProfile(id: string): Promise<UserProfile | undefined>;
  getUserProfileByUserId(userId: string): Promise<UserProfile | undefined>;
  updateUserProfile(id: string, profileData: UpdateUserProfile): Promise<UserProfile>;
  deleteUserProfile(id: string): Promise<void>;
  calculateProfileCompleteness(profile: UserProfile): number;
  
  // Job requirements operations
  createJobRequirements(requirementsData: InsertJobRequirements): Promise<JobRequirements>;
  getJobRequirements(id: string): Promise<JobRequirements | undefined>;
  getJobRequirementsByJobId(jobId: string): Promise<JobRequirements | undefined>;
  updateJobRequirements(id: string, requirementsData: Partial<InsertJobRequirements>): Promise<JobRequirements>;
  deleteJobRequirements(id: string): Promise<void>;
  
  // Job compatibility operations
  createJobCompatibility(compatibilityData: InsertJobCompatibility): Promise<JobCompatibilityScore>;
  getJobCompatibility(id: string): Promise<JobCompatibilityScore | undefined>;
  getUserJobCompatibilities(userId: string): Promise<JobCompatibilityScore[]>;
  getJobUserCompatibilities(jobId: string): Promise<JobCompatibilityScore[]>;
  updateJobCompatibility(id: string, compatibilityData: Partial<InsertJobCompatibility>): Promise<JobCompatibilityScore>;
  deleteJobCompatibility(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async createJobDescription(jobData: InsertJobDescription): Promise<JobDescription> {
    const [job] = await db
      .insert(jobDescriptions)
      .values({
        ...jobData,
        updatedAt: new Date(),
      })
      .returning();
    return job;
  }

  async getJobDescription(id: string): Promise<JobDescription | undefined> {
    const [job] = await db
      .select()
      .from(jobDescriptions)
      .where(eq(jobDescriptions.id, id));
    return job || undefined;
  }

  async getAllJobDescriptions(): Promise<JobDescription[]> {
    return await db
      .select()
      .from(jobDescriptions)
      .orderBy(desc(jobDescriptions.createdAt));
  }

  async searchJobDescriptions(query: string): Promise<JobDescription[]> {
    const searchTerm = `%${query}%`;
    return await db
      .select()
      .from(jobDescriptions)
      .where(
        or(
          ilike(jobDescriptions.company, searchTerm),
          ilike(jobDescriptions.position, searchTerm),
          ilike(jobDescriptions.location, searchTerm),
          ilike(jobDescriptions.rawDescription, searchTerm)
        )
      )
      .orderBy(desc(jobDescriptions.createdAt));
  }

  async updateJobDescription(id: string, jobData: Partial<InsertJobDescription>): Promise<JobDescription> {
    const [job] = await db
      .update(jobDescriptions)
      .set({
        ...jobData,
        updatedAt: new Date(),
      })
      .where(eq(jobDescriptions.id, id))
      .returning();
    return job;
  }

  async deleteJobDescription(id: string): Promise<void> {
    await db
      .delete(jobDescriptions)
      .where(eq(jobDescriptions.id, id));
  }

  async findPotentialDuplicates(company: string | null, position: string | null, rawDescription: string): Promise<JobDescription[]> {
    const potentialDuplicates: JobDescription[] = [];
    
    try {
      // Check for exact company + position match using database query
      if (company && position) {
        const exactMatches = await db
          .select()
          .from(jobDescriptions)
          .where(
            and(
              ilike(jobDescriptions.company, company.trim()),
              ilike(jobDescriptions.position, position.trim())
            )
          )
          .limit(10); // Limit to prevent excessive results
        
        potentialDuplicates.push(...exactMatches);
      }

      // Check for contact email matches
      const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const newEmails = rawDescription.match(emailPattern) || [];
      
      if (newEmails.length > 0) {
        for (const email of newEmails.slice(0, 3)) { // Limit to first 3 emails
          const emailMatches = await db
            .select()
            .from(jobDescriptions)
            .where(ilike(jobDescriptions.contactEmail, email.toLowerCase()))
            .limit(5);
          
          potentialDuplicates.push(...emailMatches);
        }
      }

      // For text similarity, only check recent jobs (last 100) to prevent memory issues
      const recentJobs = await db
        .select()
        .from(jobDescriptions)
        .orderBy(desc(jobDescriptions.createdAt))
        .limit(100);

      for (const job of recentJobs) {
        // Skip if already found as duplicate
        if (potentialDuplicates.some(dup => dup.id === job.id)) {
          continue;
        }

        // Check for high text similarity (threshold: 80%)
        if (job.rawDescription) {
          const similarity = calculateTextSimilarity(rawDescription, job.rawDescription);
          if (similarity >= 0.8) {
            potentialDuplicates.push(job);
          }
        }
      }

      // Remove duplicates from results (same job found multiple ways)
      const uniqueDuplicates = potentialDuplicates.filter((job, index, self) => 
        index === self.findIndex(j => j.id === job.id)
      );

      return uniqueDuplicates;
    } catch (error) {
      console.error("Database error in findPotentialDuplicates:", error);
      throw error;
    }
  }

  // User profile operations
  async createUserProfile(profileData: InsertUserProfile): Promise<UserProfile> {
    const completeness = this.calculateProfileCompleteness(profileData as UserProfile);
    const [profile] = await db
      .insert(userProfiles)
      .values({
        ...profileData,
        profileCompleteness: completeness.toString(),
        lastUpdated: new Date(),
      })
      .returning();
    return profile;
  }

  async getUserProfile(id: string): Promise<UserProfile | undefined> {
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.id, id));
    return profile || undefined;
  }

  async getUserProfileByUserId(userId: string): Promise<UserProfile | undefined> {
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId));
    return profile || undefined;
  }

  async updateUserProfile(id: string, profileData: UpdateUserProfile): Promise<UserProfile> {
    // Calculate new completeness score
    const existingProfile = await this.getUserProfile(id);
    if (!existingProfile) {
      throw new Error('Profile not found');
    }
    
    const updatedData = { ...existingProfile, ...profileData };
    const completeness = this.calculateProfileCompleteness(updatedData as UserProfile);
    
    const [profile] = await db
      .update(userProfiles)
      .set({
        ...profileData,
        profileCompleteness: completeness.toString(),
        lastUpdated: new Date(),
      })
      .where(eq(userProfiles.id, id))
      .returning();
    return profile;
  }

  async deleteUserProfile(id: string): Promise<void> {
    await db
      .delete(userProfiles)
      .where(eq(userProfiles.id, id));
  }

  calculateProfileCompleteness(profile: UserProfile): number {
    let score = 0;
    const maxScore = 100;

    // Basic information (20 points)
    if (profile.fullName) score += 5;
    if (profile.email) score += 5;
    if (profile.location) score += 5;
    if (profile.phone) score += 5;

    // Skills (25 points)
    const skills = (profile.skills as any[]) || [];
    if (skills.length > 0) score += 10;
    if (skills.length >= 5) score += 10;
    if (skills.length >= 10) score += 5;

    // Work experience (25 points)
    const experience = (profile.workExperience as any[]) || [];
    if (experience.length > 0) score += 15;
    if (experience.length >= 3) score += 10;

    // Education (15 points)
    const education = (profile.education as any[]) || [];
    if (education.length > 0) score += 15;

    // Preferences (15 points)
    const roles = (profile.preferredRoles as any[]) || [];
    const locations = (profile.preferredLocations as any[]) || [];
    if (roles.length > 0) score += 5;
    if (locations.length > 0) score += 5;
    if (profile.preferredWorkType) score += 5;

    return Math.min(maxScore, score);
  }

  // Job requirements operations
  async createJobRequirements(requirementsData: InsertJobRequirements): Promise<JobRequirements> {
    const [requirements] = await db
      .insert(jobRequirements)
      .values(requirementsData)
      .returning();
    return requirements;
  }

  async getJobRequirements(id: string): Promise<JobRequirements | undefined> {
    const [requirements] = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.id, id));
    return requirements || undefined;
  }

  async getJobRequirementsByJobId(jobId: string): Promise<JobRequirements | undefined> {
    const [requirements] = await db
      .select()
      .from(jobRequirements)
      .where(eq(jobRequirements.jobId, jobId));
    return requirements || undefined;
  }

  async updateJobRequirements(id: string, requirementsData: Partial<InsertJobRequirements>): Promise<JobRequirements> {
    const [requirements] = await db
      .update(jobRequirements)
      .set(requirementsData)
      .where(eq(jobRequirements.id, id))
      .returning();
    return requirements;
  }

  async deleteJobRequirements(id: string): Promise<void> {
    await db
      .delete(jobRequirements)
      .where(eq(jobRequirements.id, id));
  }

  // Job compatibility operations
  async createJobCompatibility(compatibilityData: InsertJobCompatibility): Promise<JobCompatibilityScore> {
    const [compatibility] = await db
      .insert(jobCompatibilityScores)
      .values(compatibilityData)
      .returning();
    return compatibility;
  }

  async getJobCompatibility(id: string): Promise<JobCompatibilityScore | undefined> {
    const [compatibility] = await db
      .select()
      .from(jobCompatibilityScores)
      .where(eq(jobCompatibilityScores.id, id));
    return compatibility || undefined;
  }

  async getUserJobCompatibilities(userId: string): Promise<JobCompatibilityScore[]> {
    return await db
      .select()
      .from(jobCompatibilityScores)
      .where(eq(jobCompatibilityScores.userId, userId))
      .orderBy(desc(jobCompatibilityScores.analysisDate));
  }

  async getJobUserCompatibilities(jobId: string): Promise<JobCompatibilityScore[]> {
    return await db
      .select()
      .from(jobCompatibilityScores)
      .where(eq(jobCompatibilityScores.jobId, jobId))
      .orderBy(desc(jobCompatibilityScores.analysisDate));
  }

  async updateJobCompatibility(id: string, compatibilityData: Partial<InsertJobCompatibility>): Promise<JobCompatibilityScore> {
    const [compatibility] = await db
      .update(jobCompatibilityScores)
      .set(compatibilityData)
      .where(eq(jobCompatibilityScores.id, id))
      .returning();
    return compatibility;
  }

  async deleteJobCompatibility(id: string): Promise<void> {
    await db
      .delete(jobCompatibilityScores)
      .where(eq(jobCompatibilityScores.id, id));
  }
}

export const storage = new DatabaseStorage();

import { jobDescriptions, type JobDescription, type InsertJobDescription } from "@shared/schema";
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
    // Get all existing jobs to compare against
    const allJobs = await this.getAllJobDescriptions();
    const potentialDuplicates: JobDescription[] = [];
    
    for (const job of allJobs) {
      let isDuplicate = false;
      
      // Check for exact company + position match
      if (company && position && job.company && job.position) {
        const companyMatch = company.toLowerCase().trim() === job.company.toLowerCase().trim();
        const positionMatch = position.toLowerCase().trim() === job.position.toLowerCase().trim();
        if (companyMatch && positionMatch) {
          isDuplicate = true;
        }
      }
      
      // Check for high text similarity (threshold: 80%)
      if (!isDuplicate && job.rawDescription) {
        const similarity = calculateTextSimilarity(rawDescription, job.rawDescription);
        if (similarity >= 0.8) {
          isDuplicate = true;
        }
      }
      
      // Check for similar contact information
      if (!isDuplicate && job.contactEmail) {
        const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const newEmails = rawDescription.match(emailPattern) || [];
        if (newEmails.some(email => email.toLowerCase() === job.contactEmail?.toLowerCase())) {
          isDuplicate = true;
        }
      }
      
      if (isDuplicate) {
        potentialDuplicates.push(job);
      }
    }
    
    return potentialDuplicates;
  }
}

export const storage = new DatabaseStorage();

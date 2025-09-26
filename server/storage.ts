import { jobDescriptions, type JobDescription, type InsertJobDescription } from "@shared/schema";
import { db } from "./db";
import { eq, desc, ilike, or } from "drizzle-orm";

export interface IStorage {
  // Job description operations
  createJobDescription(jobData: InsertJobDescription): Promise<JobDescription>;
  getJobDescription(id: string): Promise<JobDescription | undefined>;
  getAllJobDescriptions(): Promise<JobDescription[]>;
  searchJobDescriptions(query: string): Promise<JobDescription[]>;
  updateJobDescription(id: string, jobData: Partial<InsertJobDescription>): Promise<JobDescription>;
  deleteJobDescription(id: string): Promise<void>;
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
}

export const storage = new DatabaseStorage();

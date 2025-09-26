import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { parseJobDescription } from "./openai";
import { createJobDescriptionSchema, insertJobDescriptionSchema } from "@shared/schema";
import { z } from "zod";

const updateJobDescriptionSchema = insertJobDescriptionSchema.partial();

export async function registerRoutes(app: Express): Promise<Server> {
  // Check for duplicate jobs before creation
  app.post("/api/jobs/check-duplicates", async (req, res) => {
    try {
      const { rawDescription } = createJobDescriptionSchema.parse(req.body);

      if (!rawDescription.trim()) {
        return res.status(400).json({ message: "Job description cannot be empty" });
      }

      // Parse with AI to get structured data for comparison
      const parsedData = await parseJobDescription(rawDescription);

      // Check for potential duplicates
      const duplicates = await storage.findPotentialDuplicates(
        parsedData.company,
        parsedData.position,
        rawDescription
      );

      res.json({
        duplicates,
        parsedData, // Return parsed data so frontend doesn't need to parse again
      });
    } catch (error) {
      console.error("Error checking duplicates:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to check for duplicates" });
    }
  });

  // Create a new job description
  app.post("/api/jobs", async (req, res) => {
    try {
      const { rawDescription } = createJobDescriptionSchema.parse(req.body);

      if (!rawDescription.trim()) {
        return res.status(400).json({ message: "Job description cannot be empty" });
      }

      // Parse with AI
      const parsedData = await parseJobDescription(rawDescription);

      // Create job record
      const jobData = {
        rawDescription,
        company: parsedData.company,
        position: parsedData.position,
        location: parsedData.location,
        workType: parsedData.workType,
        datePosted: parsedData.datePosted,
        contactEmail: parsedData.contactEmail,
        contactPhone: parsedData.contactPhone,
        contactOther: parsedData.contactOther,
        aiConfidence: parsedData.confidence.toString(),
        extractedData: parsedData,
      };

      const job = await storage.createJobDescription(jobData);
      res.status(201).json(job);
    } catch (error) {
      console.error("Error creating job:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create job description" });
    }
  });

  // Get all job descriptions
  app.get("/api/jobs", async (req, res) => {
    try {
      const { search, location, workType, applicationStatus } = req.query;

      let jobs;
      if (search) {
        jobs = await storage.searchJobDescriptions(search as string);
      } else {
        jobs = await storage.getAllJobDescriptions();
      }

      // Apply additional filters
      if (location && location !== "All Locations") {
        jobs = jobs.filter(job => 
          job.location && job.location.toLowerCase().includes((location as string).toLowerCase())
        );
      }

      if (workType && workType !== "All Work Types") {
        jobs = jobs.filter(job => 
          job.workType && job.workType.toLowerCase() === (workType as string).toLowerCase()
        );
      }

      if (applicationStatus && applicationStatus !== "All Statuses") {
        jobs = jobs.filter(job => {
          const jobStatus = job.applicationStatus || "not_applied";
          return jobStatus === applicationStatus;
        });
      }

      // Ensure sorting is maintained after filtering
      jobs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      res.json(jobs);
    } catch (error) {
      console.error("Error fetching jobs:", error);
      res.status(500).json({ message: "Failed to fetch job descriptions" });
    }
  });

  // Get a specific job description
  app.get("/api/jobs/:id", async (req, res) => {
    try {
      const job = await storage.getJobDescription(req.params.id);
      if (!job) {
        return res.status(404).json({ message: "Job description not found" });
      }
      res.json(job);
    } catch (error) {
      console.error("Error fetching job:", error);
      res.status(500).json({ message: "Failed to fetch job description" });
    }
  });

  // Update a job description
  app.patch("/api/jobs/:id", async (req, res) => {
    try {
      const jobData = updateJobDescriptionSchema.parse(req.body);
      const job = await storage.updateJobDescription(req.params.id, jobData);
      res.json(job);
    } catch (error) {
      console.error("Error updating job:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update job description" });
    }
  });

  // Delete a job description
  app.delete("/api/jobs/:id", async (req, res) => {
    try {
      await storage.deleteJobDescription(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job:", error);
      res.status(500).json({ message: "Failed to delete job description" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

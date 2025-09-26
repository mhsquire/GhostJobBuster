import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { parseJobDescription } from "./openai";
import { 
  createJobDescriptionSchema, 
  insertJobDescriptionSchema,
  insertUserProfileSchema,
  updateUserProfileSchema,
  insertJobRequirementsSchema,
  insertJobCompatibilitySchema 
} from "@shared/schema";
import { analyzeGhostJob } from "./ghost-job-scorer";
import { extractJobRequirements } from "./job-requirements-extractor";
import { calculateJobCompatibility } from "./compatibility-scorer";
import { z } from "zod";
import { createObjectCsvWriter } from "csv-writer";
import PDFDocument from "pdfkit";
import { format, isAfter, isBefore, addDays, parseISO } from "date-fns";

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
      let parsedData;
      try {
        parsedData = await parseJobDescription(rawDescription);
      } catch (parseError) {
        console.error("Error parsing job description with AI:", parseError);
        return res.status(500).json({ 
          message: "Failed to parse job description with AI. Please try again later.",
          error: "AI_PARSING_ERROR"
        });
      }

      // Check for potential duplicates
      let duplicates;
      try {
        duplicates = await storage.findPotentialDuplicates(
          parsedData.company,
          parsedData.position,
          rawDescription
        );
      } catch (dbError) {
        console.error("Error checking for duplicates in database:", dbError);
        return res.status(500).json({ 
          message: "Failed to check for duplicates due to database error. Please try again later.",
          error: "DATABASE_ERROR"
        });
      }

      res.json({
        duplicates,
        parsedData, // Return parsed data so frontend doesn't need to parse again
      });
    } catch (error) {
      console.error("Error checking duplicates:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input data", errors: error.errors });
      }
      res.status(500).json({ 
        message: "Failed to check for duplicates",
        error: "UNKNOWN_ERROR"
      });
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

      // Create job record with ghost job analysis
      const tempJobData = {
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

      // Analyze for ghost job indicators
      const ghostJobAnalysis = analyzeGhostJob(tempJobData as any);
      
      const jobData = {
        ...tempJobData,
        ghostJobScore: ghostJobAnalysis.score.toString(),
        ghostJobFlags: ghostJobAnalysis.flags,
        ghostJobNotes: null, // User can add notes later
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

  // Get upcoming deadline reminders (must come before /:id route)
  app.get("/api/jobs/deadline-reminders", async (req, res) => {
    try {
      const allJobs = await storage.getAllJobDescriptions();
      const today = new Date();
      const sevenDaysFromNow = addDays(today, 7);
      
      const upcomingDeadlines = allJobs.filter(job => {
        // Skip jobs without deadlines
        if (!job.applicationDeadline) return false;
        
        // Skip jobs that are already completed/rejected/withdrawn
        const completedStatuses = ['rejected', 'withdrawn', 'offer'];
        if (completedStatuses.includes(job.applicationStatus?.toLowerCase() || '')) return false;
        
        try {
          // Parse the deadline date with flexible format handling
          let deadlineDate = parseISO(job.applicationDeadline);
          
          // If parseISO fails, try standard Date constructor for common formats
          if (isNaN(deadlineDate.getTime())) {
            deadlineDate = new Date(job.applicationDeadline);
          }
          
          // If still invalid, skip this job
          if (isNaN(deadlineDate.getTime())) {
            return false;
          }
          
          // Check if deadline is valid and within the next 7 days (include today)
          const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
          return deadlineDate >= startOfToday && isBefore(deadlineDate, sevenDaysFromNow);
        } catch (error) {
          // If date parsing fails, skip this job
          return false;
        }
      });

      res.json({
        count: upcomingDeadlines.length,
        deadlines: upcomingDeadlines
      });
    } catch (error) {
      console.error("Error fetching deadline reminders:", error);
      res.status(500).json({ message: "Failed to fetch deadline reminders" });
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

  // Export jobs as CSV
  app.get("/api/jobs/export/csv", async (req, res) => {
    try {
      const { search, location, workType, applicationStatus } = req.query;

      // Get filtered jobs using same logic as GET /api/jobs
      let jobs;
      if (search) {
        jobs = await storage.searchJobDescriptions(search as string);
      } else {
        jobs = await storage.getAllJobDescriptions();
      }

      // Apply filters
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

      // Create CSV writer with job data headers
      const csvPath = `/tmp/jobs_export_${Date.now()}.csv`;
      const writer = createObjectCsvWriter({
        path: csvPath,
        header: [
          { id: 'company', title: 'Company' },
          { id: 'position', title: 'Position' },
          { id: 'location', title: 'Location' },
          { id: 'workType', title: 'Work Type' },
          { id: 'applicationStatus', title: 'Application Status' },
          { id: 'datePosted', title: 'Date Posted' },
          { id: 'contactEmail', title: 'Contact Email' },
          { id: 'contactPhone', title: 'Contact Phone' },
          { id: 'contactOther', title: 'Other Contact' },
          { id: 'applicationDate', title: 'Application Date' },
          { id: 'applicationDeadline', title: 'Application Deadline' },
          { id: 'applicationNotes', title: 'Application Notes' },
          { id: 'aiConfidence', title: 'AI Confidence' },
          { id: 'createdAt', title: 'Created Date' },
          { id: 'updatedAt', title: 'Updated Date' }
        ]
      });

      // Prepare data for CSV
      const csvData = jobs.map(job => ({
        company: job.company || '',
        position: job.position || '',
        location: job.location || '',
        workType: job.workType || '',
        applicationStatus: job.applicationStatus || 'not_applied',
        datePosted: job.datePosted || '',
        contactEmail: job.contactEmail || '',
        contactPhone: job.contactPhone || '',
        contactOther: job.contactOther || '',
        applicationDate: job.applicationDate || '',
        applicationDeadline: job.applicationDeadline || '',
        applicationNotes: job.applicationNotes || '',
        aiConfidence: job.aiConfidence || '',
        createdAt: job.createdAt ? format(new Date(job.createdAt), 'yyyy-MM-dd HH:mm:ss') : '',
        updatedAt: job.updatedAt ? format(new Date(job.updatedAt), 'yyyy-MM-dd HH:mm:ss') : ''
      }));

      await writer.writeRecords(csvData);

      // Send file as download
      const filename = `jobs_export_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.csv`;
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.sendFile(csvPath);
    } catch (error) {
      console.error("Error exporting CSV:", error);
      res.status(500).json({ message: "Failed to export jobs as CSV" });
    }
  });

  // Export jobs as PDF
  app.get("/api/jobs/export/pdf", async (req, res) => {
    try {
      const { search, location, workType, applicationStatus } = req.query;

      // Get filtered jobs using same logic as GET /api/jobs
      let jobs;
      if (search) {
        jobs = await storage.searchJobDescriptions(search as string);
      } else {
        jobs = await storage.getAllJobDescriptions();
      }

      // Apply filters (same logic as CSV export)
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

      // Create PDF document
      const doc = new PDFDocument({ margin: 40 });
      const filename = `jobs_export_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Pipe the PDF to response
      doc.pipe(res);

      // Add title
      doc.fontSize(18).text('Job Applications Export', { align: 'center' });
      doc.fontSize(12).text(`Generated on ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}`, { align: 'center' });
      doc.text(`Total Jobs: ${jobs.length}`, { align: 'center' });
      doc.moveDown();

      // Add jobs data
      jobs.forEach((job, index) => {
        if (index > 0) {
          doc.addPage();
        }

        doc.fontSize(14).text(`${index + 1}. ${job.company || 'Unknown Company'} - ${job.position || 'Unknown Position'}`, { underline: true });
        doc.moveDown(0.5);

        doc.fontSize(10);
        if (job.location) doc.text(`Location: ${job.location}`);
        if (job.workType) doc.text(`Work Type: ${job.workType}`);
        if (job.applicationStatus) doc.text(`Application Status: ${job.applicationStatus.replace('_', ' ')}`);
        if (job.datePosted) doc.text(`Date Posted: ${job.datePosted}`);
        if (job.contactEmail) doc.text(`Contact Email: ${job.contactEmail}`);
        if (job.contactPhone) doc.text(`Contact Phone: ${job.contactPhone}`);
        if (job.contactOther) doc.text(`Other Contact: ${job.contactOther}`);
        if (job.applicationDate) doc.text(`Application Date: ${job.applicationDate}`);
        if (job.applicationDeadline) doc.text(`Application Deadline: ${job.applicationDeadline}`);
        if (job.applicationNotes) {
          doc.moveDown(0.5);
          doc.text('Application Notes:', { continued: false });
          doc.text(job.applicationNotes, { indent: 20 });
        }
        if (job.aiConfidence) doc.text(`AI Confidence: ${job.aiConfidence}`);
        
        doc.moveDown(0.5);
        doc.text(`Created: ${job.createdAt ? format(new Date(job.createdAt), 'yyyy-MM-dd HH:mm') : 'Unknown'}`);
        doc.text(`Updated: ${job.updatedAt ? format(new Date(job.updatedAt), 'yyyy-MM-dd HH:mm') : 'Unknown'}`);

        if (job.rawDescription) {
          doc.moveDown();
          doc.fontSize(9).text('Job Description:', { underline: true });
          doc.fontSize(8).text(job.rawDescription.substring(0, 800) + (job.rawDescription.length > 800 ? '...' : ''), { 
            align: 'left',
            width: 500
          });
        }
      });

      // Finalize the PDF
      doc.end();
    } catch (error) {
      console.error("Error exporting PDF:", error);
      res.status(500).json({ message: "Failed to export jobs as PDF" });
    }
  });

  // Re-analyze job for ghost job indicators
  app.post("/api/jobs/:id/ghost-job-analysis", async (req, res) => {
    try {
      const job = await storage.getJobDescription(req.params.id);
      if (!job) {
        return res.status(404).json({ message: "Job description not found" });
      }

      // Re-analyze for ghost job indicators
      const ghostJobAnalysis = analyzeGhostJob(job);
      
      // Update job with new analysis
      const updatedJob = await storage.updateJobDescription(req.params.id, {
        ghostJobScore: ghostJobAnalysis.score.toString(),
        ghostJobFlags: ghostJobAnalysis.flags,
      });

      res.json({
        job: updatedJob,
        analysis: ghostJobAnalysis
      });
    } catch (error) {
      console.error("Error re-analyzing ghost job:", error);
      res.status(500).json({ message: "Failed to re-analyze job for ghost job indicators" });
    }
  });

  // =====================================
  // USER PROFILE ENDPOINTS
  // =====================================

  // Create user profile
  app.post("/api/profiles", async (req, res) => {
    try {
      const validatedData = insertUserProfileSchema.parse(req.body);
      const profile = await storage.createUserProfile(validatedData);
      res.status(201).json(profile);
    } catch (error) {
      console.error("Error creating user profile:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create user profile" });
    }
  });

  // Get user profile by user ID
  app.get("/api/profiles/user/:userId", async (req, res) => {
    try {
      const profile = await storage.getUserProfileByUserId(req.params.userId);
      if (!profile) {
        return res.status(404).json({ message: "User profile not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ message: "Failed to fetch user profile" });
    }
  });

  // Update user profile
  app.put("/api/profiles/:id", async (req, res) => {
    try {
      const validatedData = updateUserProfileSchema.parse(req.body);
      const profile = await storage.updateUserProfile(req.params.id, validatedData);
      res.json(profile);
    } catch (error) {
      console.error("Error updating user profile:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user profile" });
    }
  });

  // Delete user profile
  app.delete("/api/profiles/:id", async (req, res) => {
    try {
      await storage.deleteUserProfile(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting user profile:", error);
      res.status(500).json({ message: "Failed to delete user profile" });
    }
  });

  // =====================================
  // JOB REQUIREMENTS ENDPOINTS
  // =====================================

  // Extract job requirements from job description
  app.post("/api/jobs/:id/extract-requirements", async (req, res) => {
    try {
      const job = await storage.getJobDescription(req.params.id);
      if (!job) {
        return res.status(404).json({ message: "Job description not found" });
      }

      // Extract requirements using our algorithm
      const extractedRequirements = extractJobRequirements(job);
      
      // Save to database
      const requirementsData = {
        jobId: job.id,
        requiredSkills: extractedRequirements.requiredSkills,
        experienceLevel: extractedRequirements.experienceLevel,
        minimumExperience: extractedRequirements.minimumExperience,
        educationRequirements: extractedRequirements.educationRequirements,
        certificationRequirements: extractedRequirements.certificationRequirements,
        extractionConfidence: extractedRequirements.extractionConfidence.toString(),
      };

      const requirements = await storage.createJobRequirements(requirementsData);
      
      res.json({
        requirements,
        extracted: extractedRequirements
      });
    } catch (error) {
      console.error("Error extracting job requirements:", error);
      res.status(500).json({ message: "Failed to extract job requirements" });
    }
  });

  // Get job requirements by job ID
  app.get("/api/jobs/:id/requirements", async (req, res) => {
    try {
      const requirements = await storage.getJobRequirementsByJobId(req.params.id);
      if (!requirements) {
        return res.status(404).json({ message: "Job requirements not found" });
      }
      res.json(requirements);
    } catch (error) {
      console.error("Error fetching job requirements:", error);
      res.status(500).json({ message: "Failed to fetch job requirements" });
    }
  });

  // =====================================
  // COMPATIBILITY ANALYSIS ENDPOINTS
  // =====================================

  // Calculate job compatibility for a user
  app.post("/api/compatibility/analyze", async (req, res) => {
    try {
      const { userId, jobId } = req.body;
      
      if (!userId || !jobId) {
        return res.status(400).json({ message: "Both userId and jobId are required" });
      }

      // Get user profile
      const userProfile = await storage.getUserProfileByUserId(userId);
      if (!userProfile) {
        return res.status(404).json({ message: "User profile not found" });
      }

      // Get job and requirements
      const job = await storage.getJobDescription(jobId);
      if (!job) {
        return res.status(404).json({ message: "Job description not found" });
      }

      let jobRequirements = await storage.getJobRequirementsByJobId(jobId);
      
      // Auto-extract requirements if not available
      if (!jobRequirements) {
        const extractedRequirements = extractJobRequirements(job);
        const requirementsData = {
          jobId: job.id,
          requiredSkills: extractedRequirements.requiredSkills,
          experienceLevel: extractedRequirements.experienceLevel,
          minimumExperience: extractedRequirements.minimumExperience,
          educationRequirements: extractedRequirements.educationRequirements,
          certificationRequirements: extractedRequirements.certificationRequirements,
          extractionConfidence: extractedRequirements.extractionConfidence.toString(),
        };
        jobRequirements = await storage.createJobRequirements(requirementsData);
      }

      // Calculate compatibility
      const compatibility = calculateJobCompatibility(userProfile, jobRequirements, job);
      
      // Save compatibility score
      const compatibilityData = {
        userId,
        jobId,
        overallScore: compatibility.overallScore.toString(),
        skillsScore: compatibility.skillsScore.toString(),
        experienceScore: compatibility.experienceScore.toString(),
        educationScore: compatibility.educationScore.toString(),
        locationScore: compatibility.locationScore.toString(),
        matchingSkills: compatibility.matchingSkills,
        missingSkills: compatibility.missingSkills,
        recommendations: compatibility.recommendations,
      };

      const savedCompatibility = await storage.createJobCompatibility(compatibilityData);
      
      res.json({
        compatibility: savedCompatibility,
        analysis: compatibility
      });
    } catch (error) {
      console.error("Error analyzing job compatibility:", error);
      res.status(500).json({ message: "Failed to analyze job compatibility" });
    }
  });

  // Get user's job compatibility scores
  app.get("/api/compatibility/user/:userId", async (req, res) => {
    try {
      const compatibilityScores = await storage.getUserJobCompatibilities(req.params.userId);
      res.json(compatibilityScores);
    } catch (error) {
      console.error("Error fetching user compatibilities:", error);
      res.status(500).json({ message: "Failed to fetch user compatibility scores" });
    }
  });

  // Get job's user compatibility scores
  app.get("/api/compatibility/job/:jobId", async (req, res) => {
    try {
      const compatibilityScores = await storage.getJobUserCompatibilities(req.params.jobId);
      res.json(compatibilityScores);
    } catch (error) {
      console.error("Error fetching job compatibilities:", error);
      res.status(500).json({ message: "Failed to fetch job compatibility scores" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ParsedJobData {
  company: string | null;
  position: string | null;
  location: string | null;
  workType: "remote" | "hybrid" | "onsite" | null;
  datePosted: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactOther: string | null;
  confidence: number;
}

export async function parseJobDescription(jobDescription: string): Promise<ParsedJobData> {
  try {
    // Input validation
    if (!jobDescription || typeof jobDescription !== 'string') {
      throw new Error("Invalid job description input");
    }

    if (jobDescription.length > 50000) {
      throw new Error("Job description too long (max 50,000 characters)");
    }

    const prompt = `
You are an expert job description parser. Analyze the following job description and extract key information. Return your response in JSON format with these exact fields:

{
  "company": "Company name or null if not found",
  "position": "Job title/position or null if not found", 
  "location": "Location (city, state/country) or null if not found",
  "workType": "remote", "hybrid", "onsite", or null if not specified",
  "datePosted": "Date posted in a readable format or null if not found",
  "contactEmail": "Email address or null if not found",
  "contactPhone": "Phone number or null if not found", 
  "contactOther": "Other contact information (website, etc.) or null if not found",
  "confidence": "Overall confidence score from 0.0 to 1.0 based on how clearly the information was stated"
}

Guidelines:
- Extract only information that is explicitly stated
- For workType, look for keywords like "remote", "hybrid", "on-site", "work from home", etc.
- If location mentions "remote" but also has a city, classify as "hybrid" if both are mentioned
- Return null for any field where information is not clearly available
- Be conservative with confidence scoring

Job Description:
${jobDescription}
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: "You are a precise job description parser that extracts structured data from job postings."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
    });

    if (!response.choices || !response.choices[0] || !response.choices[0].message) {
      throw new Error("Invalid response from OpenAI API");
    }

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Empty response from OpenAI API");
    }

    let parsedData;
    try {
      parsedData = JSON.parse(content);
    } catch (jsonError) {
      console.error("Failed to parse OpenAI JSON response:", content);
      throw new Error("Invalid JSON response from OpenAI API");
    }
    
    return {
      company: parsedData.company || null,
      position: parsedData.position || null,
      location: parsedData.location || null,
      workType: parsedData.workType || null,
      datePosted: parsedData.datePosted || null,
      contactEmail: parsedData.contactEmail || null,
      contactPhone: parsedData.contactPhone || null,
      contactOther: parsedData.contactOther || null,
      confidence: Math.max(0, Math.min(1, parsedData.confidence || 0)),
    };
  } catch (error) {
    console.error("Error in parseJobDescription:", error);
    
    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes('timeout')) {
        throw new Error("Request timeout while parsing job description with AI");
      } else if (error.message.includes('rate')) {
        throw new Error("API rate limit exceeded, please try again later");
      } else if (error.message.includes('Invalid JSON')) {
        throw new Error("AI returned invalid response format");
      }
    }
    
    throw new Error("Failed to parse job description: " + (error as Error).message);
  }
}

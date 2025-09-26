import type { JobDescription, JobRequirements } from "@shared/schema";

// Job requirement extraction from job descriptions
interface ExtractedRequirements {
  requiredSkills: {skill: string, importance: 'required' | 'preferred' | 'nice-to-have'}[];
  experienceLevel: string;
  minimumExperience: string;
  educationRequirements: {degree: string, field?: string, required: boolean}[];
  certificationRequirements: {name: string, required: boolean}[];
  extractionConfidence: number; // 0-100
}

/**
 * Extract job requirements from job description using pattern matching and keywords
 */
export function extractJobRequirements(job: JobDescription): ExtractedRequirements {
  const description = job.rawDescription?.toLowerCase() || '';
  const position = job.position?.toLowerCase() || '';
  
  // Extract technical skills
  const requiredSkills = extractTechnicalSkills(description, position);
  
  // Extract experience level
  const experienceLevel = extractExperienceLevel(description, position);
  
  // Extract minimum experience years
  const minimumExperience = extractMinimumExperience(description);
  
  // Extract education requirements
  const educationRequirements = extractEducationRequirements(description);
  
  // Extract certification requirements
  const certificationRequirements = extractCertificationRequirements(description);
  
  // Calculate extraction confidence
  const confidence = calculateExtractionConfidence(description, {
    requiredSkills,
    experienceLevel,
    minimumExperience,
    educationRequirements,
    certificationRequirements
  });

  return {
    requiredSkills,
    experienceLevel,
    minimumExperience,
    educationRequirements,
    certificationRequirements,
    extractionConfidence: confidence
  };
}

function extractTechnicalSkills(description: string, position: string): {skill: string, importance: 'required' | 'preferred' | 'nice-to-have'}[] {
  const skills: {skill: string, importance: 'required' | 'preferred' | 'nice-to-have'}[] = [];
  
  // Technical skills database
  const technicalSkills = [
    // Programming languages
    'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'go', 'rust', 'php', 'ruby', 'swift', 'kotlin',
    // Frontend
    'react', 'vue', 'angular', 'svelte', 'html', 'css', 'sass', 'tailwind', 'bootstrap',
    // Backend
    'node.js', 'express', 'fastapi', 'django', 'spring', 'rails', 'laravel', 'asp.net',
    // Databases
    'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'sqlite',
    // Cloud/DevOps
    'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'jenkins', 'gitlab', 'github actions',
    // Tools/Frameworks
    'git', 'linux', 'windows', 'figma', 'photoshop', 'tableau', 'powerbi',
    // Methodologies
    'agile', 'scrum', 'kanban', 'tdd', 'ci/cd', 'microservices'
  ];

  // Extract skills with importance
  for (const skill of technicalSkills) {
    const skillPattern = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    
    if (skillPattern.test(description) || skillPattern.test(position)) {
      let importance: 'required' | 'preferred' | 'nice-to-have' = 'preferred';
      
      // Determine importance based on context
      const requiredPattern = new RegExp(`(required|must have|essential|mandatory).{0,50}\\b${skill}\\b|\\b${skill}\\b.{0,50}(required|must have|essential|mandatory)`, 'i');
      const preferredPattern = new RegExp(`(preferred|nice to have|desired|bonus).{0,50}\\b${skill}\\b|\\b${skill}\\b.{0,50}(preferred|nice to have|desired|bonus)`, 'i');
      
      if (requiredPattern.test(description)) {
        importance = 'required';
      } else if (preferredPattern.test(description)) {
        importance = 'nice-to-have';
      }
      
      skills.push({ skill: skill.toLowerCase(), importance });
    }
  }

  return skills;
}

function extractExperienceLevel(description: string, position: string): string {
  // Experience level patterns
  const seniorPattern = /(senior|lead|principal|staff|architect|expert)/i;
  const midPattern = /(mid-level|intermediate|3-5 years|4-6 years|5-7 years)/i;
  const juniorPattern = /(junior|entry|entry-level|associate|0-2 years|1-3 years|new grad|recent graduate)/i;
  const executivePattern = /(director|vp|vice president|head of|chief|manager)/i;

  if (executivePattern.test(position) || executivePattern.test(description)) {
    return 'executive';
  } else if (seniorPattern.test(position) || seniorPattern.test(description)) {
    return 'senior';
  } else if (midPattern.test(position) || midPattern.test(description)) {
    return 'mid';
  } else if (juniorPattern.test(position) || juniorPattern.test(description)) {
    return 'entry';
  }
  
  return 'mid'; // Default assumption
}

function extractMinimumExperience(description: string): string {
  // Extract years of experience
  const experiencePattern = /(\d+)[\s-]*(?:to[\s-]*\d+)?[\s-]*(?:\+)?[\s-]*years?[\s-]*(?:of)?[\s-]*(?:experience|exp)/gi;
  const matches = description.match(experiencePattern);
  
  if (matches && matches.length > 0) {
    // Extract the first number from the first match
    const numberMatch = matches[0].match(/(\d+)/);
    if (numberMatch) {
      return numberMatch[1];
    }
  }
  
  return '0'; // Default to 0 if not specified
}

function extractEducationRequirements(description: string): {degree: string, field?: string, required: boolean}[] {
  const requirements: {degree: string, field?: string, required: boolean}[] = [];
  
  // Degree patterns
  const degreePatterns = [
    { pattern: /(bachelor'?s?|bs|ba)\s*(?:degree)?(?:\s*in\s*([^,.]+))?/gi, degree: "Bachelor's" },
    { pattern: /(master'?s?|ms|ma|mba)\s*(?:degree)?(?:\s*in\s*([^,.]+))?/gi, degree: "Master's" },
    { pattern: /(phd|ph\.?d\.?|doctorate)\s*(?:degree)?(?:\s*in\s*([^,.]+))?/gi, degree: "PhD" },
    { pattern: /(associate'?s?|aa|as)\s*(?:degree)?(?:\s*in\s*([^,.]+))?/gi, degree: "Associate's" }
  ];

  for (const { pattern, degree } of degreePatterns) {
    const matches = Array.from(description.matchAll(pattern));
    
    for (const match of matches) {
      const field = match[2]?.trim();
      const required = /required|must have|mandatory/.test(description.substring(Math.max(0, match.index! - 100), match.index! + 100));
      
      requirements.push({
        degree,
        field: field || undefined,
        required
      });
    }
  }

  return requirements;
}

function extractCertificationRequirements(description: string): {name: string, required: boolean}[] {
  const requirements: {name: string, required: boolean}[] = [];
  
  // Common certifications
  const certifications = [
    'aws certified', 'azure certified', 'gcp certified', 'pmp', 'cissp', 'cism', 'cisa',
    'scrum master', 'product owner', 'salesforce certified', 'cisco certified', 'comptia'
  ];

  for (const cert of certifications) {
    const certPattern = new RegExp(`\\b${cert.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
    
    if (certPattern.test(description)) {
      const required = /required|must have|mandatory/.test(description);
      requirements.push({
        name: cert,
        required
      });
    }
  }

  return requirements;
}

function calculateExtractionConfidence(description: string, extracted: any): number {
  let confidence = 50; // Base confidence
  
  // Increase confidence based on description length and detail
  if (description.length > 500) confidence += 20;
  if (description.length > 1000) confidence += 10;
  
  // Increase confidence based on number of extracted items
  if (extracted.requiredSkills.length > 3) confidence += 10;
  if (extracted.educationRequirements.length > 0) confidence += 10;
  if (extracted.certificationRequirements.length > 0) confidence += 10;
  
  // Decrease confidence for very short descriptions
  if (description.length < 200) confidence -= 30;
  
  return Math.min(100, Math.max(10, confidence));
}
import type { JobDescription } from "@shared/schema";

// Ghost job red flags and scoring criteria
interface GhostJobFlag {
  type: string;
  severity: 'low' | 'medium' | 'high';
  points: number;
  message: string;
}

interface GhostJobAnalysis {
  score: number; // 0-100 (higher = more likely to be ghost job)
  flags: GhostJobFlag[];
  confidence: 'low' | 'medium' | 'high';
}

/**
 * Analyze a job description for ghost job indicators
 */
export function analyzeGhostJob(job: JobDescription): GhostJobAnalysis {
  const flags: GhostJobFlag[] = [];
  let totalPoints = 0;

  // Check for vague company information
  if (!job.company || job.company.toLowerCase().includes('confidential') || 
      job.company.toLowerCase().includes('stealth') || job.company.length < 3) {
    const flag: GhostJobFlag = {
      type: 'vague_company',
      severity: 'high',
      points: 25,
      message: 'Company name is missing, confidential, or unusually vague'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Check for overly generic job titles
  const genericTitles = [
    'software engineer', 'developer', 'manager', 'specialist', 'analyst',
    'coordinator', 'associate', 'representative', 'consultant'
  ];
  if (job.position && genericTitles.some(title => 
    job.position!.toLowerCase() === title)) {
    const flag: GhostJobFlag = {
      type: 'generic_title',
      severity: 'medium',
      points: 15,
      message: 'Job title is extremely generic with no specialization'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Check for missing or vague location
  if (!job.location || job.location.toLowerCase().includes('remote') ||
      job.location.toLowerCase().includes('anywhere') ||
      job.location.toLowerCase().includes('multiple locations')) {
    const flag: GhostJobFlag = {
      type: 'vague_location',
      severity: 'medium',
      points: 10,
      message: 'Location is missing, overly broad, or suspiciously vague'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Check for missing contact information
  if (!job.contactEmail && !job.contactPhone && !job.contactOther) {
    const flag: GhostJobFlag = {
      type: 'no_contact_info',
      severity: 'high',
      points: 20,
      message: 'No specific contact information provided'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Check for suspiciously short job description
  if (job.rawDescription && job.rawDescription.length < 200) {
    const flag: GhostJobFlag = {
      type: 'short_description',
      severity: 'medium',
      points: 15,
      message: 'Job description is unusually short and lacks detail'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Check for unrealistic requirement combinations
  if (job.rawDescription) {
    const desc = job.rawDescription.toLowerCase();
    const seniorKeywords = ['senior', '5+ years', '5 years', 'lead', 'architect'];
    const entryKeywords = ['entry level', 'junior', 'no experience', '0 years'];
    
    const hasSenior = seniorKeywords.some(keyword => desc.includes(keyword));
    const hasEntry = entryKeywords.some(keyword => desc.includes(keyword));
    
    if (hasSenior && hasEntry) {
      const flag: GhostJobFlag = {
        type: 'conflicting_requirements',
        severity: 'high',
        points: 25,
        message: 'Conflicting experience requirements (both senior and entry-level)'
      };
      flags.push(flag);
      totalPoints += flag.points;
    }

    // Check for excessive skill requirements
    const techSkills = desc.match(/\b(python|javascript|java|react|angular|vue|node|docker|kubernetes|aws|azure|gcp|sql|nosql|mongodb|postgresql|redis|elasticsearch|tensorflow|pytorch|machine learning|ai|blockchain|devops|cicd|jenkins|git|linux|windows|mac)\b/gi) || [];
    if (techSkills.length > 15) {
      const flag: GhostJobFlag = {
        type: 'excessive_skills',
        severity: 'medium',
        points: 15,
        message: `Unrealistic number of required skills (${techSkills.length} technologies)`
      };
      flags.push(flag);
      totalPoints += flag.points;
    }
  }

  // Check for generic email domains
  if (job.contactEmail) {
    const genericDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com'];
    const emailDomain = job.contactEmail.split('@')[1]?.toLowerCase();
    if (emailDomain && genericDomains.includes(emailDomain)) {
      const flag: GhostJobFlag = {
        type: 'generic_email',
        severity: 'medium',
        points: 12,
        message: 'Contact email uses generic/personal domain instead of company domain'
      };
      flags.push(flag);
      totalPoints += flag.points;
    }
  }

  // Check for missing date posted
  if (!job.datePosted) {
    const flag: GhostJobFlag = {
      type: 'no_date_posted',
      severity: 'low',
      points: 8,
      message: 'No posting date provided'
    };
    flags.push(flag);
    totalPoints += flag.points;
  }

  // Calculate final score (capped at 100)
  const score = Math.min(totalPoints, 100);

  // Determine confidence level
  let confidence: 'low' | 'medium' | 'high';
  if (flags.length >= 4 || score >= 70) {
    confidence = 'high';
  } else if (flags.length >= 2 || score >= 40) {
    confidence = 'medium';
  } else {
    confidence = 'low';
  }

  return {
    score,
    flags,
    confidence
  };
}

/**
 * Get ghost job score classification
 */
export function getGhostJobClassification(score: number): {
  label: string;
  color: string;
  description: string;
} {
  if (score >= 70) {
    return {
      label: 'High Risk',
      color: 'red',
      description: 'Strong indicators suggest this may be a ghost job'
    };
  } else if (score >= 40) {
    return {
      label: 'Medium Risk',
      color: 'orange',
      description: 'Some red flags detected, proceed with caution'
    };
  } else if (score >= 20) {
    return {
      label: 'Low Risk',
      color: 'yellow',
      description: 'Minor concerns identified'
    };
  } else {
    return {
      label: 'Legitimate',
      color: 'green',
      description: 'No significant ghost job indicators detected'
    };
  }
}
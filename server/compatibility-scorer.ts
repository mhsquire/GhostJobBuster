import type { UserProfile, JobRequirements, JobDescription } from "@shared/schema";

// Compatibility analysis between user profile and job requirements
interface CompatibilityAnalysis {
  overallScore: number; // 0-100
  skillsScore: number;
  experienceScore: number;
  educationScore: number;
  locationScore: number;
  matchingSkills: {skill: string, userLevel: string, importance: string}[];
  missingSkills: {skill: string, importance: string}[];
  recommendations: string[];
}

/**
 * Calculate compatibility score between user profile and job requirements
 */
export function calculateJobCompatibility(
  userProfile: UserProfile,
  jobRequirements: JobRequirements,
  jobDescription: JobDescription
): CompatibilityAnalysis {
  
  // Calculate individual component scores
  const skillsAnalysis = calculateSkillsScore(userProfile, jobRequirements);
  const experienceScore = calculateExperienceScore(userProfile, jobRequirements);
  const educationScore = calculateEducationScore(userProfile, jobRequirements);
  const locationScore = calculateLocationScore(userProfile, jobDescription);
  
  // Calculate weighted overall score
  const overallScore = Math.round(
    (skillsAnalysis.score * 0.4) +  // 40% weight on skills
    (experienceScore * 0.3) +       // 30% weight on experience  
    (educationScore * 0.2) +        // 20% weight on education
    (locationScore * 0.1)           // 10% weight on location
  );

  // Generate recommendations
  const recommendations = generateRecommendations(
    skillsAnalysis,
    experienceScore,
    educationScore,
    locationScore,
    userProfile,
    jobRequirements
  );

  return {
    overallScore,
    skillsScore: skillsAnalysis.score,
    experienceScore,
    educationScore,
    locationScore,
    matchingSkills: skillsAnalysis.matching,
    missingSkills: skillsAnalysis.missing,
    recommendations
  };
}

function calculateSkillsScore(userProfile: UserProfile, jobRequirements: JobRequirements): {
  score: number;
  matching: {skill: string, userLevel: string, importance: string}[];
  missing: {skill: string, importance: string}[];
} {
  const userSkills = (userProfile.skills as any[]) || [];
  const requiredSkills = (jobRequirements.requiredSkills as any[]) || [];
  
  if (requiredSkills.length === 0) {
    return { score: 50, matching: [], missing: [] }; // Neutral score if no requirements
  }

  const matching: {skill: string, userLevel: string, importance: string}[] = [];
  const missing: {skill: string, importance: string}[] = [];
  
  let totalWeightedScore = 0;
  let totalWeight = 0;

  for (const reqSkill of requiredSkills) {
    const skillName = reqSkill.skill?.toLowerCase();
    const importance = reqSkill.importance || 'preferred';
    
    // Weight by importance
    const weight = importance === 'required' ? 3 : importance === 'preferred' ? 2 : 1;
    totalWeight += weight;

    // Find matching user skill
    const userSkill = userSkills.find(us => 
      us.skill?.toLowerCase() === skillName ||
      us.skill?.toLowerCase().includes(skillName) ||
      skillName.includes(us.skill?.toLowerCase())
    );

    if (userSkill) {
      // Calculate skill level score
      const levelScore = getSkillLevelScore(userSkill.level);
      totalWeightedScore += levelScore * weight;
      
      matching.push({
        skill: skillName,
        userLevel: userSkill.level || 'unknown',
        importance
      });
    } else {
      // Missing skill
      missing.push({
        skill: skillName,
        importance
      });
    }
  }

  const score = totalWeight > 0 ? Math.round((totalWeightedScore / totalWeight) * 100) : 0;
  
  return {
    score: Math.min(100, score),
    matching,
    missing
  };
}

function getSkillLevelScore(level: string): number {
  switch (level?.toLowerCase()) {
    case 'expert': return 1.0;
    case 'advanced': return 0.8;
    case 'intermediate': return 0.6;
    case 'beginner': return 0.4;
    default: return 0.5; // Unknown level
  }
}

function calculateExperienceScore(userProfile: UserProfile, jobRequirements: JobRequirements): number {
  const userExperience = (userProfile.workExperience as any[]) || [];
  const requiredLevel = jobRequirements.experienceLevel || 'mid';
  const minYears = parseInt(jobRequirements.minimumExperience || '0');
  
  // Calculate total years of experience
  const totalUserYears = userExperience.reduce((total, exp) => {
    // Try to parse duration (assuming format like "2 years", "6 months", etc.)
    const duration = exp.duration?.toLowerCase() || '';
    const yearMatch = duration.match(/(\d+)\s*year/);
    const monthMatch = duration.match(/(\d+)\s*month/);
    
    let years = 0;
    if (yearMatch) years += parseInt(yearMatch[1]);
    if (monthMatch) years += parseInt(monthMatch[1]) / 12;
    
    return total + years;
  }, 0);

  // Base score based on years of experience
  let score = 0;
  if (totalUserYears >= minYears) {
    score = 70; // Base score for meeting minimum
    
    // Bonus for exceeding minimum
    const excess = totalUserYears - minYears;
    score += Math.min(30, excess * 5); // Up to 30 bonus points
  } else {
    // Penalty for not meeting minimum
    const deficit = minYears - totalUserYears;
    score = Math.max(0, 70 - (deficit * 10));
  }

  // Adjust based on experience level match
  const levelMapping = {
    'entry': { min: 0, max: 2 },
    'mid': { min: 2, max: 5 },
    'senior': { min: 5, max: 10 },
    'executive': { min: 8, max: 999 }
  };

  const requiredRange = levelMapping[requiredLevel as keyof typeof levelMapping] || levelMapping.mid;
  
  if (totalUserYears >= requiredRange.min && totalUserYears <= requiredRange.max) {
    score += 10; // Bonus for appropriate experience level
  }

  return Math.min(100, score);
}

function calculateEducationScore(userProfile: UserProfile, jobRequirements: JobRequirements): number {
  const userEducation = (userProfile.education as any[]) || [];
  const requiredEducation = (jobRequirements.educationRequirements as any[]) || [];
  
  if (requiredEducation.length === 0) {
    return 70; // Neutral score if no education requirements
  }

  let score = 0;
  let hasMatchingDegree = false;

  for (const reqEd of requiredEducation) {
    const reqDegree = reqEd.degree?.toLowerCase();
    const reqField = reqEd.field?.toLowerCase();
    const isRequired = reqEd.required;

    // Check if user has matching degree
    for (const userEd of userEducation) {
      const userDegree = userEd.degree?.toLowerCase();
      const userField = userEd.field?.toLowerCase();

      // Degree level matching
      if (userDegree?.includes(reqDegree) || reqDegree?.includes(userDegree)) {
        hasMatchingDegree = true;
        score += isRequired ? 50 : 30;

        // Field matching bonus
        if (reqField && userField?.includes(reqField)) {
          score += 20;
        }
      }
    }
  }

  // Base score if no specific match but has some education
  if (!hasMatchingDegree && userEducation.length > 0) {
    score = 40; // Some education is better than none
  }

  return Math.min(100, score);
}

function calculateLocationScore(userProfile: UserProfile, jobDescription: JobDescription): number {
  const userLocations = (userProfile.preferredLocations as string[]) || [];
  const userWorkType = userProfile.preferredWorkType || 'any';
  const jobLocation = jobDescription.location?.toLowerCase() || '';
  const jobWorkType = jobDescription.workType?.toLowerCase() || '';

  // Perfect match for remote work preference
  if (userWorkType === 'remote' && jobWorkType === 'remote') {
    return 100;
  }

  // Work type mismatch penalty
  if (userWorkType !== 'any' && jobWorkType !== userWorkType && jobWorkType !== 'remote') {
    return 30; // Significant penalty for work type mismatch
  }

  // Location matching for non-remote jobs
  if (jobWorkType !== 'remote' && userLocations.length > 0) {
    for (const userLoc of userLocations) {
      if (jobLocation.includes(userLoc.toLowerCase()) || userLoc.toLowerCase().includes(jobLocation)) {
        return 90; // High score for location match
      }
    }
    return 40; // Location mismatch for non-remote job
  }

  return 70; // Neutral score
}

function generateRecommendations(
  skillsAnalysis: any,
  experienceScore: number,
  educationScore: number,
  locationScore: number,
  userProfile: UserProfile,
  jobRequirements: JobRequirements
): string[] {
  const recommendations: string[] = [];

  // Skills recommendations
  if (skillsAnalysis.score < 60) {
    const requiredMissing = skillsAnalysis.missing.filter((s: any) => s.importance === 'required');
    if (requiredMissing.length > 0) {
      recommendations.push(`Consider learning these required skills: ${requiredMissing.map((s: any) => s.skill).join(', ')}`);
    }
    
    const preferredMissing = skillsAnalysis.missing.filter((s: any) => s.importance === 'preferred');
    if (preferredMissing.length > 0) {
      recommendations.push(`To strengthen your application, consider these preferred skills: ${preferredMissing.slice(0, 3).map((s: any) => s.skill).join(', ')}`);
    }
  }

  // Experience recommendations
  if (experienceScore < 60) {
    const minYears = parseInt(jobRequirements.minimumExperience || '0');
    if (minYears > 0) {
      recommendations.push(`This role requires ${minYears}+ years of experience. Consider highlighting relevant projects or internships to demonstrate your capabilities.`);
    }
  }

  // Education recommendations
  if (educationScore < 50) {
    const requiredEd = (jobRequirements.educationRequirements as any[])?.filter(ed => ed.required) || [];
    if (requiredEd.length > 0) {
      recommendations.push(`Consider pursuing relevant education: ${requiredEd.map(ed => ed.degree).join(', ')}`);
    }
  }

  // Location recommendations
  if (locationScore < 60) {
    if (jobRequirements.jobId) {
      recommendations.push('Consider if you can relocate or if remote work arrangements are possible for this role.');
    }
  }

  // Positive reinforcement
  if (skillsAnalysis.matching.length > 0) {
    recommendations.push(`Highlight these matching skills in your application: ${skillsAnalysis.matching.slice(0, 5).map((s: any) => s.skill).join(', ')}`);
  }

  return recommendations;
}
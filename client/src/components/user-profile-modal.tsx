import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { insertUserProfileSchema } from "@shared/schema";
import { X, Plus, User, Brain, Briefcase, GraduationCap, Star } from "lucide-react";
import { z } from "zod";

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  existingProfile?: any;
}

// Form schema based on insertUserProfileSchema
const profileFormSchema = insertUserProfileSchema.extend({
  skills: z.array(z.object({
    skill: z.string().min(1, "Skill name is required"),
    level: z.enum(["beginner", "intermediate", "advanced", "expert"]),
    yearsExperience: z.number().min(0).max(50)
  })).optional(),
  workExperience: z.array(z.object({
    company: z.string().min(1, "Company name is required"),
    position: z.string().min(1, "Position is required"),
    duration: z.string().min(1, "Duration is required"),
    description: z.string().optional(),
    technologies: z.array(z.string()).optional()
  })).optional(),
  education: z.array(z.object({
    institution: z.string().min(1, "Institution is required"),
    degree: z.string().min(1, "Degree is required"),
    field: z.string().optional(),
    graduationYear: z.number().min(1950).max(2030)
  })).optional(),
  preferredRoles: z.array(z.string()).optional(),
  preferredLocations: z.array(z.string()).optional()
});

type ProfileFormData = z.infer<typeof profileFormSchema>;

export function UserProfileModal({ isOpen, onClose, userId, existingProfile }: UserProfileModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [skills, setSkills] = useState(existingProfile?.skills || []);
  const [workExperience, setWorkExperience] = useState(existingProfile?.workExperience || []);
  const [education, setEducation] = useState(existingProfile?.education || []);
  const [preferredRoles, setPreferredRoles] = useState(existingProfile?.preferredRoles || []);
  const [preferredLocations, setPreferredLocations] = useState(existingProfile?.preferredLocations || []);

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      userId: userId || "",
      fullName: existingProfile?.fullName || "",
      email: existingProfile?.email || "",
      phone: existingProfile?.phone || "",
      location: existingProfile?.location || "",
      preferredWorkType: existingProfile?.preferredWorkType || "any",
      salaryExpectation: existingProfile?.salaryExpectation || "",
      skills: skills,
      workExperience: workExperience,
      education: education,
      preferredRoles: preferredRoles,
      preferredLocations: preferredLocations
    },
  });

  const createProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const response = await fetch("/api/profiles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          skills,
          workExperience,
          education,
          preferredRoles,
          preferredLocations
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to create profile");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile Created",
        description: "Your profile has been created successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create profile",
        variant: "destructive",
      });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const response = await fetch(`/api/profiles/${existingProfile.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          skills,
          workExperience,
          education,
          preferredRoles,
          preferredLocations
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to update profile");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ProfileFormData) => {
    if (existingProfile) {
      updateProfileMutation.mutate(data);
    } else {
      createProfileMutation.mutate(data);
    }
  };

  const addSkill = () => {
    setSkills([...skills, { skill: "", level: "beginner", yearsExperience: 0 }]);
  };

  const removeSkill = (index: number) => {
    setSkills(skills.filter((_: any, i: number) => i !== index));
  };

  const addWorkExperience = () => {
    setWorkExperience([...workExperience, { 
      company: "", 
      position: "", 
      duration: "", 
      description: "",
      technologies: []
    }]);
  };

  const removeWorkExperience = (index: number) => {
    setWorkExperience(workExperience.filter((_: any, i: number) => i !== index));
  };

  const addEducation = () => {
    setEducation([...education, { 
      institution: "", 
      degree: "", 
      field: "",
      graduationYear: new Date().getFullYear()
    }]);
  };

  const removeEducation = (index: number) => {
    setEducation(education.filter((_: any, i: number) => i !== index));
  };

  const addPreferredRole = (role: string) => {
    if (role && !preferredRoles.includes(role)) {
      setPreferredRoles([...preferredRoles, role]);
    }
  };

  const removePreferredRole = (index: number) => {
    setPreferredRoles(preferredRoles.filter((_: any, i: number) => i !== index));
  };

  const addPreferredLocation = (location: string) => {
    if (location && !preferredLocations.includes(location)) {
      setPreferredLocations([...preferredLocations, location]);
    }
  };

  const removePreferredLocation = (index: number) => {
    setPreferredLocations(preferredLocations.filter((_: any, i: number) => i !== index));
  };

  // Calculate profile completeness
  const calculateCompleteness = () => {
    let score = 0;
    if (form.watch("fullName")) score += 5;
    if (form.watch("email")) score += 5;
    if (form.watch("location")) score += 5;
    if (form.watch("phone")) score += 5;
    if (skills.length > 0) score += 10;
    if (skills.length >= 5) score += 10;
    if (skills.length >= 10) score += 5;
    if (workExperience.length > 0) score += 15;
    if (workExperience.length >= 3) score += 10;
    if (education.length > 0) score += 15;
    if (preferredRoles.length > 0) score += 5;
    if (preferredLocations.length > 0) score += 5;
    if (form.watch("preferredWorkType")) score += 5;
    return Math.min(100, score);
  };

  const completeness = calculateCompleteness();

  return (
    <Dialog open={isOpen} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <User className="h-5 w-5" />
            <span>{existingProfile ? "Edit Profile" : "Create Profile"}</span>
          </DialogTitle>
          <DialogDescription>
            Manage your skills, experience, and job preferences to get better job matches.
          </DialogDescription>
        </DialogHeader>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Profile Completeness</span>
            <span className="text-sm text-muted-foreground">{completeness}%</span>
          </div>
          <Progress value={completeness} className="h-2" />
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="h-4 w-4" />
                  <span>Basic Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} value={field.value || ""} data-testid="input-full-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="john@example.com" {...field} value={field.value || ""} data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="+1 (555) 123-4567" {...field} value={field.value || ""} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input placeholder="San Francisco, CA" {...field} value={field.value || ""} data-testid="input-location" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Skills */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    <Brain className="h-4 w-4" />
                    <span>Skills</span>
                  </CardTitle>
                  <Button type="button" onClick={addSkill} size="sm" data-testid="button-add-skill">
                    <Plus className="h-4 w-4 mr-1" />
                    Add Skill
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {skills.map((skill: any, index: number) => (
                  <div key={index} className="flex items-center space-x-2 p-3 border rounded-lg">
                    <Input
                      placeholder="Skill name"
                      value={skill.skill}
                      onChange={(e) => {
                        const newSkills = [...skills];
                        newSkills[index].skill = e.target.value;
                        setSkills(newSkills);
                      }}
                      data-testid={`input-skill-name-${index}`}
                    />
                    <Select
                      value={skill.level}
                      onValueChange={(value) => {
                        const newSkills = [...skills];
                        newSkills[index].level = value;
                        setSkills(newSkills);
                      }}
                    >
                      <SelectTrigger className="w-32" data-testid={`select-skill-level-${index}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                        <SelectItem value="expert">Expert</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      placeholder="Years"
                      className="w-20"
                      min="0"
                      max="50"
                      value={skill.yearsExperience}
                      onChange={(e) => {
                        const newSkills = [...skills];
                        newSkills[index].yearsExperience = parseInt(e.target.value) || 0;
                        setSkills(newSkills);
                      }}
                      data-testid={`input-skill-years-${index}`}
                    />
                    <Button
                      type="button"
                      onClick={() => removeSkill(index)}
                      size="sm"
                      variant="outline"
                      data-testid={`button-remove-skill-${index}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {skills.length === 0 && (
                  <p className="text-muted-foreground text-center py-4">No skills added yet.</p>
                )}
              </CardContent>
            </Card>

            {/* Job Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Star className="h-4 w-4" />
                  <span>Job Preferences</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="preferredWorkType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred Work Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger data-testid="select-work-type">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="remote">Remote</SelectItem>
                          <SelectItem value="hybrid">Hybrid</SelectItem>
                          <SelectItem value="onsite">On-site</SelectItem>
                          <SelectItem value="any">Any</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="salaryExpectation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Salary Expectation</FormLabel>
                      <FormControl>
                        <Input placeholder="$80,000 - $120,000" {...field} value={field.value || ""} data-testid="input-salary" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createProfileMutation.isPending || updateProfileMutation.isPending}
                data-testid="button-save-profile"
              >
                {createProfileMutation.isPending || updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
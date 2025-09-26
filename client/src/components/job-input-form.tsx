import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Wand2, Save, X, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { JobDescription } from "@shared/schema";

interface JobInputFormProps {
  editingJob?: JobDescription | null;
  onCancelEdit?: () => void;
}

export function JobInputForm({ editingJob, onCancelEdit }: JobInputFormProps) {
  const [jobDescription, setJobDescription] = useState("");
  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");
  const [location, setLocation] = useState("");
  const [workType, setWorkType] = useState("");
  const [datePosted, setDatePosted] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactOther, setContactOther] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("not_applied");
  
  // Duplicate checking state
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [duplicates, setDuplicates] = useState<JobDescription[]>([]);
  const [parsedJobData, setParsedJobData] = useState<any>(null);
  const [pendingJobDescription, setPendingJobDescription] = useState("");
  
  const isEditing = !!editingJob;
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Set form values when editing
  useEffect(() => {
    if (editingJob) {
      setJobDescription(editingJob.rawDescription || "");
      setCompany(editingJob.company || "");
      setPosition(editingJob.position || "");
      setLocation(editingJob.location || "");
      setWorkType(editingJob.workType || "not_specified");
      setDatePosted(editingJob.datePosted || "");
      setContactEmail(editingJob.contactEmail || "");
      setContactPhone(editingJob.contactPhone || "");
      setContactOther(editingJob.contactOther || "");
      setApplicationStatus(editingJob.applicationStatus || "not_applied");
    } else {
      // Clear form when not editing
      setJobDescription("");
      setCompany("");
      setPosition("");
      setLocation("");
      setWorkType("not_specified");
      setDatePosted("");
      setContactEmail("");
      setContactPhone("");
      setContactOther("");
      setApplicationStatus("not_applied");
    }
  }, [editingJob]);

  // Mutation for checking duplicates before creation
  const checkDuplicatesMutation = useMutation({
    mutationFn: async (rawDescription: string) => {
      const response = await apiRequest("POST", "/api/jobs/check-duplicates", { rawDescription });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.duplicates && data.duplicates.length > 0) {
        // Show duplicates dialog
        setDuplicates(data.duplicates);
        setParsedJobData(data.parsedData);
        setDuplicateDialogOpen(true);
      } else {
        // No duplicates found, create job directly
        createJobDirectly();
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to check for duplicates",
        variant: "destructive",
      });
    },
  });

  const createJobMutation = useMutation({
    mutationFn: async (rawDescription: string) => {
      const response = await apiRequest("POST", "/api/jobs", { rawDescription });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: isEditing ? "Job updated successfully!" : "Job description parsed and saved successfully!",
      });
      if (!isEditing) {
        setJobDescription("");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      if (isEditing && onCancelEdit) {
        onCancelEdit();
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to parse job description",
        variant: "destructive",
      });
    },
  });

  // Helper function to create job directly using raw description
  const createJobDirectly = async () => {
    // Backend expects only { rawDescription } and handles AI parsing internally
    const response = await apiRequest("POST", "/api/jobs", { rawDescription: pendingJobDescription });
    const result = await response.json();
    
    toast({
      title: "Success",
      description: "Job description parsed and saved successfully!",
    });
    setJobDescription("");
    queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    
    return result;
  };

  const updateJobMutation = useMutation({
    mutationFn: async (jobData: Partial<JobDescription>) => {
      if (!editingJob?.id) throw new Error("No job ID for update");
      const response = await apiRequest("PATCH", `/api/jobs/${editingJob.id}`, jobData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Job updated successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      if (onCancelEdit) {
        onCancelEdit();
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update job",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isEditing) {
      // Update existing job with manual fields
      const jobData = {
        rawDescription: jobDescription,
        company: company || null,
        position: position || null,
        location: location || null,
        workType: workType === "not_specified" ? null : workType,
        applicationStatus: applicationStatus,
        datePosted: datePosted || null,
        contactEmail: contactEmail || null,
        contactPhone: contactPhone || null,
        contactOther: contactOther || null,
      };
      updateJobMutation.mutate(jobData);
    } else {
      // Create new job with duplicate checking
      if (!jobDescription.trim()) {
        toast({
          title: "Error",
          description: "Please enter a job description",
          variant: "destructive",
        });
        return;
      }
      setPendingJobDescription(jobDescription.trim());
      checkDuplicatesMutation.mutate(jobDescription.trim());
    }
  };

  const handleClear = () => {
    setJobDescription("");
    setCompany("");
    setPosition("");
    setLocation("");
    setWorkType("");
    setDatePosted("");
    setContactEmail("");
    setContactPhone("");
    setContactOther("");
    setApplicationStatus("not_applied");
  };

  const handleCancel = () => {
    if (onCancelEdit) {
      onCancelEdit();
    }
  };

  // Duplicate dialog handlers
  const handleProceedWithDuplicate = async () => {
    setDuplicateDialogOpen(false);
    try {
      await createJobDirectly(parsedJobData);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create job",
        variant: "destructive",
      });
    }
  };

  const handleCancelDuplicate = () => {
    setDuplicateDialogOpen(false);
    setDuplicates([]);
    setParsedJobData(null);
    setPendingJobDescription("");
  };

  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-foreground mb-2">
            {isEditing ? "Edit Job Description" : "Parse New Job Description"}
          </h2>
          <p className="text-muted-foreground">
            {isEditing 
              ? "Edit the extracted information below to correct any parsing errors." 
              : "Paste a job description below and our AI will automatically extract key information."
            }
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="jobDescription" className="text-sm font-medium text-foreground">
              Job Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="jobDescription"
              data-testid="input-job-description"
              placeholder="Paste the complete job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="w-full h-48 mt-2 resize-none"
              required
            />
          </div>

          {isEditing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="company" className="text-sm font-medium text-foreground">Company</Label>
                <Input
                  id="company"
                  data-testid="input-company"
                  placeholder="Company name"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="position" className="text-sm font-medium text-foreground">Position</Label>
                <Input
                  id="position"
                  data-testid="input-position"
                  placeholder="Job position/title"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="location" className="text-sm font-medium text-foreground">Location</Label>
                <Input
                  id="location"
                  data-testid="input-location"
                  placeholder="Job location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="workType" className="text-sm font-medium text-foreground">Work Type</Label>
                <Select value={workType} onValueChange={setWorkType}>
                  <SelectTrigger className="mt-1" data-testid="select-work-type">
                    <SelectValue placeholder="Select work type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_specified">Not specified</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                    <SelectItem value="onsite">Onsite</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="datePosted" className="text-sm font-medium text-foreground">Date Posted</Label>
                <Input
                  id="datePosted"
                  data-testid="input-date-posted"
                  placeholder="Date posted"
                  value={datePosted}
                  onChange={(e) => setDatePosted(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="contactEmail" className="text-sm font-medium text-foreground">Contact Email</Label>
                <Input
                  id="contactEmail"
                  data-testid="input-contact-email"
                  placeholder="Contact email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="contactPhone" className="text-sm font-medium text-foreground">Contact Phone</Label>
                <Input
                  id="contactPhone"
                  data-testid="input-contact-phone"
                  placeholder="Contact phone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="contactOther" className="text-sm font-medium text-foreground">Other Contact</Label>
                <Input
                  id="contactOther"
                  data-testid="input-contact-other"
                  placeholder="Other contact info"
                  value={contactOther}
                  onChange={(e) => setContactOther(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="applicationStatus" className="text-sm font-medium text-foreground">Application Status</Label>
                <Select value={applicationStatus} onValueChange={setApplicationStatus}>
                  <SelectTrigger className="mt-1" data-testid="select-application-status-edit">
                    <SelectValue placeholder="Select application status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_applied">Not Applied</SelectItem>
                    <SelectItem value="applied">Applied</SelectItem>
                    <SelectItem value="interviewing">Interviewing</SelectItem>
                    <SelectItem value="offer">Offer</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="withdrawn">Withdrawn</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          
          <div className="flex items-center space-x-4">
            <Button 
              type="submit" 
              data-testid={isEditing ? "button-save-job" : "button-parse-job"}
              disabled={createJobMutation.isPending || updateJobMutation.isPending}
              className="font-medium"
            >
              {(createJobMutation.isPending || updateJobMutation.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>{isEditing ? "Saving..." : "Parsing..."}</span>
                </>
              ) : (
                <>
                  {isEditing ? (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="mr-2 h-4 w-4" />
                      <span>Parse with AI</span>
                    </>
                  )}
                </>
              )}
            </Button>
            
            {isEditing ? (
              <Button 
                type="button"
                variant="secondary"
                onClick={handleCancel}
                data-testid="button-cancel-edit"
                disabled={updateJobMutation.isPending}
              >
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
            ) : (
              <Button 
                type="button"
                variant="secondary"
                onClick={handleClear}
                data-testid="button-clear-form"
                disabled={createJobMutation.isPending}
              >
                Clear
              </Button>
            )}
            
            {!isEditing && (
              <div className="text-sm text-muted-foreground flex items-center">
                <span className="mr-1">ℹ️</span>
                Processing typically takes 2-3 seconds
              </div>
            )}
          </div>
        </form>
      </CardContent>

      {/* Duplicate Detection Dialog */}
      <Dialog open={duplicateDialogOpen} onOpenChange={setDuplicateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Potential Duplicate Jobs Found
            </DialogTitle>
            <DialogDescription>
              We found {duplicates.length} existing job{duplicates.length > 1 ? 's' : ''} that might be similar to the one you're trying to add.
              Please review them below and decide whether to proceed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {duplicates.map((duplicate, index) => (
              <div key={duplicate.id} className="border rounded-lg p-4 bg-muted/50">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <h4 className="font-medium text-sm">
                      {duplicate.company || "Unknown Company"} - {duplicate.position || "Unknown Position"}
                    </h4>
                    <div className="flex gap-2 mt-1">
                      {duplicate.location && (
                        <Badge variant="secondary" className="text-xs">{duplicate.location}</Badge>
                      )}
                      {duplicate.workType && (
                        <Badge variant="outline" className="text-xs">{duplicate.workType}</Badge>
                      )}
                      {duplicate.applicationStatus && (
                        <Badge 
                          variant={
                            duplicate.applicationStatus === "applied" ? "default" :
                            duplicate.applicationStatus === "interviewing" ? "secondary" :
                            duplicate.applicationStatus === "offer" ? "default" :
                            duplicate.applicationStatus === "rejected" ? "destructive" :
                            duplicate.applicationStatus === "withdrawn" ? "secondary" :
                            "outline"
                          }
                          className="text-xs"
                        >
                          {duplicate.applicationStatus.replace('_', ' ')}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {duplicate.createdAt && new Date(duplicate.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {duplicate.rawDescription?.substring(0, 150)}...
                </p>
              </div>
            ))}
          </div>

          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleCancelDuplicate}
              data-testid="button-cancel-duplicate"
            >
              Cancel
            </Button>
            <Button
              onClick={handleProceedWithDuplicate}
              data-testid="button-proceed-duplicate"
              disabled={checkDuplicatesMutation.isPending}
            >
              Proceed Anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

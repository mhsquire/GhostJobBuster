import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building, Mail, Edit, Trash2, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { JobDescription } from "@shared/schema";

interface JobDetailModalProps {
  job: JobDescription | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (job: JobDescription) => void;
}

export function JobDetailModal({ job, isOpen, onClose, onEdit }: JobDetailModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedStatus, setSelectedStatus] = useState<string>("not_applied");

  const deleteJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("DELETE", `/api/jobs/${jobId}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Job description deleted successfully!",
      });
      onClose();
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete job description",
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ jobId, status }: { jobId: string; status: string }) => {
      await apiRequest("PATCH", `/api/jobs/${jobId}`, {
        applicationStatus: status,
      });
    },
    onSuccess: (_, variables) => {
      setSelectedStatus(variables.status);
      toast({
        title: "Success",
        description: "Application status updated successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update status",
        variant: "destructive",
      });
    },
  });

  // Update selected status when job changes
  useEffect(() => {
    if (job) {
      setSelectedStatus(job.applicationStatus || "not_applied");
    }
  }, [job]);

  if (!job) return null;

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this job description?")) {
      deleteJobMutation.mutate(job.id);
    }
  };

  const handleEdit = () => {
    onEdit(job);
    onClose();
  };

  const getWorkTypeBadgeVariant = (workType: string | null) => {
    switch (workType?.toLowerCase()) {
      case "remote":
        return "default";
      case "hybrid":
        return "secondary";
      case "onsite":
        return "outline";
      default:
        return "secondary";
    }
  };

  const getStatusBadgeVariant = (status: string | null) => {
    switch (status?.toLowerCase()) {
      case "applied":
        return "default";
      case "interviewing":
        return "secondary";
      case "offer":
        return "default";
      case "rejected":
        return "destructive";
      case "withdrawn":
        return "outline";
      case "not_applied":
      default:
        return "secondary";
    }
  };

  const getStatusDisplayText = (status: string | null) => {
    switch (status?.toLowerCase()) {
      case "not_applied":
        return "Not Applied";
      case "applied":
        return "Applied";
      case "interviewing":
        return "Interviewing";
      case "offer":
        return "Offer";
      case "rejected":
        return "Rejected";
      case "withdrawn":
        return "Withdrawn";
      default:
        return "Not Applied";
    }
  };

  const handleStatusUpdate = (newStatus: string) => {
    updateStatusMutation.mutate({ jobId: job!.id, status: newStatus });
  };

  const confidencePercent = job.aiConfidence ? Math.round(parseFloat(job.aiConfidence) * 100) : 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
              <Building className="text-primary text-lg" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground" data-testid="text-job-title">
                {job.position || "Position Not Specified"}
              </h2>
              <p className="text-muted-foreground" data-testid="text-company-name">
                {job.company || "Company Not Specified"}
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="overflow-y-auto max-h-[calc(90vh-200px)]">
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Location</label>
                <p className="text-foreground mt-1" data-testid="text-job-location">
                  {job.location || "Not specified"}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Work Type</label>
                <div className="mt-1">
                  <Badge variant={getWorkTypeBadgeVariant(job.workType)} data-testid="badge-work-type">
                    {job.workType || "Not specified"}
                  </Badge>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Date Posted</label>
                <p className="text-foreground mt-1" data-testid="text-date-posted">
                  {job.datePosted || "Not specified"}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Application Status</label>
                <div className="mt-1 flex items-center space-x-2">
                  <Badge variant={getStatusBadgeVariant(job.applicationStatus || "not_applied")} data-testid="badge-application-status">
                    {getStatusDisplayText(job.applicationStatus || "not_applied")}
                  </Badge>
                  <Select 
                    value={selectedStatus} 
                    onValueChange={handleStatusUpdate}
                    disabled={updateStatusMutation.isPending}
                  >
                    <SelectTrigger className="w-40" data-testid="select-status-update">
                      <SelectValue />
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
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Contact Information</label>
                <div className="mt-1 space-y-2">
                  {job.contactEmail && (
                    <a 
                      href={`mailto:${job.contactEmail}`}
                      className="text-primary hover:text-primary/80 transition-colors flex items-center space-x-2"
                      data-testid="link-contact-email"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{job.contactEmail}</span>
                    </a>
                  )}
                  {job.contactPhone && (
                    <p className="text-foreground" data-testid="text-contact-phone">
                      📞 {job.contactPhone}
                    </p>
                  )}
                  {job.contactOther && (
                    <p className="text-foreground" data-testid="text-contact-other">
                      {job.contactOther}
                    </p>
                  )}
                  {!job.contactEmail && !job.contactPhone && !job.contactOther && (
                    <p className="text-muted-foreground">Not specified</p>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">AI Confidence</label>
                <div className="mt-1">
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 bg-muted rounded-full h-2">
                      <div 
                        className="bg-green-500 h-2 rounded-full" 
                        style={{ width: `${confidencePercent}%` }}
                        data-testid="progress-ai-confidence"
                      />
                    </div>
                    <span className="text-sm text-muted-foreground" data-testid="text-confidence-percent">
                      {confidencePercent}%
                    </span>
                  </div>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Last Updated</label>
                <p className="text-foreground mt-1" data-testid="text-last-updated">
                  {job.updatedAt ? new Date(job.updatedAt).toLocaleDateString() : "Unknown"}
                </p>
              </div>
            </div>
          </div>
          
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-3 block">Complete Job Description</label>
            <div 
              className="bg-muted rounded-lg p-4 text-sm text-foreground whitespace-pre-line max-h-80 overflow-y-auto overflow-x-auto"
              style={{ scrollbarWidth: 'thin', scrollbarGutter: 'stable' }}
              data-testid="text-full-description"
            >
              {job.rawDescription}
            </div>
          </div>
        </div>
        
        <div className="pt-6 border-t border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Button 
                variant="secondary" 
                onClick={handleEdit}
                data-testid="button-edit-job"
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Job
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleDelete}
                disabled={deleteJobMutation.isPending}
                data-testid="button-delete-job"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {deleteJobMutation.isPending ? "Deleting..." : "Delete Job"}
              </Button>
            </div>
            <Button onClick={onClose} data-testid="button-close-modal">
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building, Search, Eye, Edit, Trash2, Download, RefreshCw, FilterX, FileText, FileSpreadsheet, Clock, AlertTriangle, Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { JobDetailModal } from "./job-detail-modal";
import type { JobDescription } from "@shared/schema";

interface JobDashboardProps {
  onEditJob: (job: JobDescription) => void;
}

export function JobDashboard({ onEditJob }: JobDashboardProps) {
  const [selectedJob, setSelectedJob] = useState<JobDescription | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("All Locations");
  const [workTypeFilter, setWorkTypeFilter] = useState("All Work Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const { toast } = useToast();

  const { data: jobs = [], isLoading, refetch } = useQuery({
    queryKey: ["/api/jobs", searchQuery, locationFilter, workTypeFilter, statusFilter],
    queryFn: async ({ queryKey }) => {
      const [, search, location, workType, status] = queryKey;
      const params = new URLSearchParams();
      
      if (search) params.append("search", search as string);
      if (location !== "All Locations") params.append("location", location as string);
      if (workType !== "All Work Types") params.append("workType", workType as string);
      if (status !== "All Statuses") params.append("applicationStatus", status as string);
      
      const response = await fetch(`/api/jobs?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch jobs");
      return response.json();
    },
  });

  // Query for deadline reminders
  const { data: deadlineData } = useQuery({
    queryKey: ["/api/jobs/deadline-reminders"],
    queryFn: async () => {
      const response = await fetch("/api/jobs/deadline-reminders");
      if (!response.ok) throw new Error("Failed to fetch deadline reminders");
      return response.json();
    },
    refetchInterval: 5 * 60 * 1000, // Check every 5 minutes
  });

  // Show deadline notification when reminders are found
  useEffect(() => {
    if (deadlineData && deadlineData.count > 0) {
      const deadlines = deadlineData.deadlines;
      const message = deadlines.length === 1 
        ? `Application deadline approaching for ${deadlines[0].company} - ${deadlines[0].position}`
        : `${deadlines.length} application deadlines approaching in the next 7 days`;

      toast({
        title: "⏰ Deadline Reminder",
        description: message,
        variant: "default",
        duration: 10000, // Show for 10 seconds
      });
    }
  }, [deadlineData, toast]);

  const handleViewJob = (job: JobDescription) => {
    setSelectedJob(job);
    setIsModalOpen(true);
  };

  const handleEditJob = (job: JobDescription) => {
    onEditJob(job);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setLocationFilter("All Locations");
    setWorkTypeFilter("All Work Types");
    setStatusFilter("All Statuses");
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams();
    if (searchQuery) params.append("search", searchQuery);
    if (locationFilter !== "All Locations") params.append("location", locationFilter);
    if (workTypeFilter !== "All Work Types") params.append("workType", workTypeFilter);
    if (statusFilter !== "All Statuses") params.append("applicationStatus", statusFilter);
    
    const url = `/api/jobs/export/csv?${params.toString()}`;
    window.open(url, '_blank');
  };

  const handleExportPDF = () => {
    const params = new URLSearchParams();
    if (searchQuery) params.append("search", searchQuery);
    if (locationFilter !== "All Locations") params.append("location", locationFilter);
    if (workTypeFilter !== "All Work Types") params.append("workType", workTypeFilter);
    if (statusFilter !== "All Statuses") params.append("applicationStatus", statusFilter);
    
    const url = `/api/jobs/export/pdf?${params.toString()}`;
    window.open(url, '_blank');
  };

  // Helper function to check if deadline is approaching  
  const isDeadlineApproaching = (job: JobDescription) => {
    if (!job.applicationDeadline) return false;
    
    // Skip completed applications
    const completedStatuses = ['rejected', 'withdrawn', 'offer'];
    if (completedStatuses.includes(job.applicationStatus?.toLowerCase() || '')) return false;
    
    try {
      const deadlineDate = new Date(job.applicationDeadline);
      
      // Check if date is valid
      if (isNaN(deadlineDate.getTime())) {
        return false;
      }
      
      const today = new Date();
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(today.getDate() + 7);
      
      // Include today's deadlines by using start of today
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      return deadlineDate >= startOfToday && deadlineDate <= sevenDaysFromNow;
    } catch (error) {
      return false;
    }
  };

  // Helper function to get deadline urgency
  const getDeadlineUrgency = (job: JobDescription) => {
    if (!job.applicationDeadline) return null;
    
    try {
      const deadlineDate = new Date(job.applicationDeadline);
      const today = new Date();
      const diffDays = Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDays <= 1) return 'urgent'; // 1 day or less
      if (diffDays <= 3) return 'soon'; // 2-3 days
      if (diffDays <= 7) return 'upcoming'; // 4-7 days
      return null;
    } catch (error) {
      return null;
    }
  };

  // Helper function to get ghost job classification
  const getGhostJobClassification = (score: number | string) => {
    const numScore = typeof score === 'string' ? parseInt(score) : score;
    if (isNaN(numScore)) return null;
    
    if (numScore >= 70) {
      return {
        label: 'High Risk',
        color: 'red',
        icon: ShieldAlert,
        description: 'Strong indicators suggest this may be a ghost job'
      };
    } else if (numScore >= 40) {
      return {
        label: 'Medium Risk', 
        color: 'orange',
        icon: Shield,
        description: 'Some red flags detected, proceed with caution'
      };
    } else if (numScore >= 20) {
      return {
        label: 'Low Risk',
        color: 'yellow',
        icon: Shield,
        description: 'Minor concerns identified'
      };
    } else {
      return {
        label: 'Legitimate',
        color: 'green',
        icon: ShieldCheck,
        description: 'No significant ghost job indicators detected'
      };
    }
  };

  // Helper function to get ghost job score badge variant
  const getGhostJobBadgeVariant = (score: number | string) => {
    const numScore = typeof score === 'string' ? parseInt(score) : score;
    if (isNaN(numScore)) return 'secondary';
    
    if (numScore >= 70) return 'destructive';
    if (numScore >= 40) return 'secondary';
    if (numScore >= 20) return 'outline';
    return 'default';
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

  const uniqueLocations = Array.from(
    new Set(jobs.map((job: JobDescription) => job.location).filter(Boolean))
  );

  const uniqueWorkTypes = Array.from(
    new Set(jobs.map((job: JobDescription) => job.workType).filter(Boolean))
  );

  const uniqueStatuses = Array.from(
    new Set(jobs.map((job: JobDescription) => job.applicationStatus).filter(Boolean))
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-card rounded-lg border border-border p-4">
          <div className="animate-pulse space-y-4">
            <div className="h-10 bg-muted rounded"></div>
            <div className="grid grid-cols-4 gap-4">
              <div className="h-8 bg-muted rounded"></div>
              <div className="h-8 bg-muted rounded"></div>
              <div className="h-8 bg-muted rounded"></div>
              <div className="h-8 bg-muted rounded"></div>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-lg border border-border">
          <div className="p-6 animate-pulse">
            <div className="h-6 bg-muted rounded mb-4"></div>
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-muted rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search and Filter Section */}
      <Card className="shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search companies, positions, or locations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-jobs"
                />
              </div>
            </div>
            
            <div className="flex gap-2 flex-wrap">
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                <SelectTrigger className="w-40" data-testid="select-location-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All Locations">All Locations</SelectItem>
                  {uniqueLocations.map((location) => (
                    <SelectItem key={location as string} value={location as string}>
                      {location as string}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={workTypeFilter} onValueChange={setWorkTypeFilter}>
                <SelectTrigger className="w-40" data-testid="select-worktype-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All Work Types">All Work Types</SelectItem>
                  {uniqueWorkTypes.map((workType) => (
                    <SelectItem key={workType as string} value={workType as string}>
                      {workType as string}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40" data-testid="select-status-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All Statuses">All Statuses</SelectItem>
                  {uniqueStatuses.map((status) => (
                    <SelectItem key={status as string} value={status as string}>
                      {getStatusDisplayText(status as string)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Button variant="secondary" onClick={clearFilters} data-testid="button-clear-filters">
                <FilterX className="mr-2 h-4 w-4" />
                Clear Filters
              </Button>
              
              <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-csv">
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
              
              <Button variant="outline" onClick={handleExportPDF} data-testid="button-export-pdf">
                <FileText className="mr-2 h-4 w-4" />
                Export PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Jobs Dashboard */}
      <Card className="shadow-sm">
        <div className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Parsed Job Descriptions</h2>
              <p className="text-muted-foreground mt-1">
                <span data-testid="text-job-count">{jobs.length}</span> jobs parsed and organized
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => refetch()}
                data-testid="button-refresh-jobs"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        
        {jobs.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Building className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">No job descriptions found</h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery || locationFilter !== "All Locations" || workTypeFilter !== "All Work Types"
                ? "Try adjusting your search filters or clearing them to see all jobs."
                : "Start by parsing your first job description above."}
            </p>
            {(searchQuery || locationFilter !== "All Locations" || workTypeFilter !== "All Work Types" || statusFilter !== "All Statuses") && (
              <Button variant="outline" onClick={clearFilters} data-testid="button-clear-filters-empty">
                Clear Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className="font-medium text-muted-foreground">Company</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Position</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Location</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Work Type</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Status</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Ghost Job Risk</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Date Posted</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Contact</TableHead>
                  <TableHead className="font-medium text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job: JobDescription) => (
                  <TableRow key={job.id} className="hover:bg-muted/50" data-testid={`row-job-${job.id}`}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                          <Building className="text-primary text-sm h-4 w-4" />
                        </div>
                        <span className="font-medium text-foreground" data-testid="text-company">
                          {job.company || "Unknown Company"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-foreground" data-testid="text-position">
                        {job.position || "Position Not Specified"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground" data-testid="text-location">
                        {job.location || "Not specified"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getWorkTypeBadgeVariant(job.workType)} data-testid="badge-work-type">
                        {job.workType || "Not specified"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Badge variant={getStatusBadgeVariant(job.applicationStatus || "not_applied")} data-testid="badge-application-status">
                          {getStatusDisplayText(job.applicationStatus || "not_applied")}
                        </Badge>
                        {/* Deadline indicator */}
                        {isDeadlineApproaching(job) && (
                          <div className="flex items-center space-x-1">
                            {getDeadlineUrgency(job) === 'urgent' && (
                              <AlertTriangle className="h-4 w-4 text-red-500" title={`Deadline: ${job.applicationDeadline} (Urgent!)`} data-testid="icon-deadline-urgent" />
                            )}
                            {getDeadlineUrgency(job) === 'soon' && (
                              <Clock className="h-4 w-4 text-orange-500" title={`Deadline: ${job.applicationDeadline} (Soon)`} data-testid="icon-deadline-soon" />
                            )}
                            {getDeadlineUrgency(job) === 'upcoming' && (
                              <Clock className="h-4 w-4 text-yellow-500" title={`Deadline: ${job.applicationDeadline} (Upcoming)`} data-testid="icon-deadline-upcoming" />
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {/* Ghost Job Risk Indicator */}
                      {job.ghostJobScore ? (
                        <div className="flex items-center space-x-2">
                          {(() => {
                            const classification = getGhostJobClassification(job.ghostJobScore);
                            if (!classification) return <span className="text-muted-foreground">-</span>;
                            
                            const IconComponent = classification.icon;
                            return (
                              <>
                                <Badge 
                                  variant={getGhostJobBadgeVariant(job.ghostJobScore)}
                                  className="flex items-center space-x-1"
                                  data-testid="badge-ghost-job-score"
                                >
                                  <IconComponent className="h-3 w-3" />
                                  <span>{classification.label}</span>
                                </Badge>
                                {job.ghostJobFlags && Array.isArray(job.ghostJobFlags) && job.ghostJobFlags.length > 0 && (
                                  <span 
                                    className="text-xs text-muted-foreground cursor-help"
                                    title={`${job.ghostJobFlags.length} red flags detected`}
                                    data-testid="text-ghost-job-flags-count"
                                  >
                                    ({job.ghostJobFlags.length} flags)
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Not analyzed</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground" data-testid="text-date">
                        {job.datePosted || "Not specified"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {job.contactEmail ? (
                        <a 
                          href={`mailto:${job.contactEmail}`}
                          className="text-primary hover:text-primary/80 transition-colors"
                          data-testid="link-contact"
                        >
                          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                            <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                          </svg>
                        </a>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewJob(job)}
                          data-testid="button-view-job"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditJob(job)}
                          data-testid="button-edit-job"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <JobDetailModal
        job={selectedJob}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onEdit={onEditJob}
      />
    </div>
  );
}

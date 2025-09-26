import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Wand2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export function JobInputForm() {
  const [jobDescription, setJobDescription] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createJobMutation = useMutation({
    mutationFn: async (rawDescription: string) => {
      const response = await apiRequest("POST", "/api/jobs", { rawDescription });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Job description parsed and saved successfully!",
      });
      setJobDescription("");
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to parse job description",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobDescription.trim()) {
      toast({
        title: "Error",
        description: "Please enter a job description",
        variant: "destructive",
      });
      return;
    }
    createJobMutation.mutate(jobDescription.trim());
  };

  const handleClear = () => {
    setJobDescription("");
  };

  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-foreground mb-2">Parse New Job Description</h2>
          <p className="text-muted-foreground">Paste a job description below and our AI will automatically extract key information.</p>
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
          
          <div className="flex items-center space-x-4">
            <Button 
              type="submit" 
              data-testid="button-parse-job"
              disabled={createJobMutation.isPending}
              className="font-medium"
            >
              {createJobMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>Parsing...</span>
                </>
              ) : (
                <>
                  <Wand2 className="mr-2 h-4 w-4" />
                  <span>Parse with AI</span>
                </>
              )}
            </Button>
            
            <Button 
              type="button"
              variant="secondary"
              onClick={handleClear}
              data-testid="button-clear-form"
              disabled={createJobMutation.isPending}
            >
              Clear
            </Button>
            
            <div className="text-sm text-muted-foreground flex items-center">
              <span className="mr-1">ℹ️</span>
              Processing typically takes 2-3 seconds
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

import { useState } from "react";
import { JobInputForm } from "@/components/job-input-form";
import { JobDashboard } from "@/components/job-dashboard";
import { Bot, Bell, Settings, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobDescription } from "@shared/schema";

export default function Home() {
  const [editingJob, setEditingJob] = useState<JobDescription | null>(null);

  const handleEditJob = (job: JobDescription) => {
    setEditingJob(job);
    // Scroll to top to show the form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="bg-primary text-primary-foreground rounded-lg p-2">
                <Bot className="text-xl h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground" data-testid="text-app-title">JobParser Pro</h1>
                <p className="text-xs text-muted-foreground">AI-Powered Job Analysis</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm" data-testid="button-notifications">
                <Bell className="text-lg h-5 w-5" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-settings">
                <Settings className="text-lg h-5 w-5" />
              </Button>
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <User className="text-primary-foreground text-sm h-4 w-4" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <JobInputForm 
          editingJob={editingJob} 
          onCancelEdit={() => setEditingJob(null)} 
        />
        <JobDashboard onEditJob={handleEditJob} />
      </div>
    </div>
  );
}

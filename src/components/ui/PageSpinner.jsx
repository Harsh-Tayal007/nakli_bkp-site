import { Shield } from "lucide-react";

export function PageSpinner() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
      <div className="w-16 h-16 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
        <Shield className="h-8 w-8 text-primary animate-pulse" />
      </div>
      <div className="text-muted-foreground font-medium font-heading animate-pulse tracking-widest uppercase text-sm">
        Loading...
      </div>
    </div>
  );
}

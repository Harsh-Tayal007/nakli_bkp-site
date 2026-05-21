
import { Shield } from "lucide-react";
import { motion } from "framer-motion";

export function PageSpinner() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center space-y-4">
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
        className="relative flex items-center justify-center w-16 h-16 rounded-xl bg-primary/10 border border-primary/20"
      >
        <Shield className="h-8 w-8 text-primary" />
        <div className="absolute inset-0 rounded-xl border border-primary/50 animate-ping opacity-20"></div>
      </motion.div>
      <div className="text-muted-foreground font-medium font-heading animate-pulse tracking-widest uppercase text-sm">
        Loading...
      </div>
    </div>
  );
}

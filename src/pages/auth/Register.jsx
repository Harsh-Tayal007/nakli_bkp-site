import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff, UserPlus } from "lucide-react";

export function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState("");
  
  const { register, checkSession, user, isLoading } = useAuthStore();
  const navigate = useNavigate();

  // On mount, try to restore any existing session silently
  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    try {
      setSubmitting(true);
      await register(email, password, username);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err.message && err.message.includes("session is active")) {
        await checkSession().catch(() => {});
        navigate("/dashboard", { replace: true });
        return;
      }
      setLocalError(err.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  // Password strength logic (basic example based on reference)
  const pwdLen = password.length;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decorations */}
      <div className="pointer-events-none absolute w-[400px] h-[400px] rounded-full blur-3xl opacity-20 bg-primary top-[-120px] left-[-120px]" />
      <div className="pointer-events-none absolute w-[400px] h-[400px] rounded-full blur-3xl opacity-10 bg-amber-500 bottom-[-120px] right-[-120px]" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full max-w-md p-8 bg-card/80 backdrop-blur-xl border border-border rounded-2xl shadow-2xl"
      >
        <div className="text-center mb-8">
          <div className="mx-auto w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center shadow-lg shadow-primary/20 mb-4">
            <UserPlus className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-heading font-black text-foreground mb-2">Create Account</h1>
          <p className="text-muted-foreground text-sm">Join the HailBantai community</p>
        </div>

        {localError && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mb-6 p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-sm text-center">
            {localError}
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="username" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Username</Label>
            <Input
              id="username"
              type="text"
              placeholder="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="h-11 bg-background text-foreground border-border focus:ring-primary"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 bg-background text-foreground border-border focus:ring-primary"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 bg-background text-foreground border-border focus:ring-primary pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {/* Password Strength Indicator */}
            {password && (
              <div className="flex gap-1 mt-2">
                {[...Array(4)].map((_, i) => {
                  let bgClass = "bg-muted";
                  if (pwdLen >= 8 + i * 2) {
                    if (i === 0) bgClass = "bg-red-500";
                    else if (i === 1) bgClass = "bg-amber-500";
                    else if (i === 2) bgClass = "bg-sky-500";
                    else bgClass = "bg-emerald-500";
                  }
                  return <div key={i} className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${bgClass}`} />;
                })}
              </div>
            )}
          </div>

          <Button 
            type="submit" 
            className="w-full h-11 mt-2 text-base font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]" 
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Account...
              </>
            ) : "Sign Up"}
          </Button>
        </form>

        <div className="mt-8 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline transition-colors">
            Sign in
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

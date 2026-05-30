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
  const [oauthLoading, setOauthLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  
  const { register, loginWithGoogle, checkSession, user, isNewUser, isLoading } = useAuthStore();
  const navigate = useNavigate();

  // On mount, try to restore any existing session silently
  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // If already logged in, redirect to dashboard atomically
  useEffect(() => {
    if (user) {
      if (isNewUser) {
        navigate("/dashboard/settings", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [user, isNewUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    try {
      setSubmitting(true);
      await register(email, password, username);
      // navigation is handled by the user/isNewUser useEffect above
    } catch (err) {
      if (err.message && err.message.includes("session is active")) {
        await checkSession().catch(() => {});
        return;
      }
      setLocalError(err.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLocalError("");
    try {
      setOauthLoading(true);
      await loginWithGoogle();
    } catch (err) {
      setLocalError(err.message || "Google registration failed. Please try again.");
      setOauthLoading(false);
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
          <div className="mx-auto w-12 h-12 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center shadow-lg mb-4">
            <img src="/logo.png" alt="HailBantai" className="w-10 h-10 object-cover rounded-xl" />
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

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border/80" />
          </div>
          <div className="relative flex justify-center text-xs uppercase font-bold tracking-wider">
            <span className="bg-card/90 px-3 text-muted-foreground">Or continue with</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full h-11 bg-background hover:bg-white/[0.03] border-border hover:border-muted-foreground/30 active:scale-[0.98] transition-all flex items-center justify-center gap-3 font-semibold text-sm shadow-md"
          onClick={handleGoogleLogin}
          disabled={submitting || oauthLoading}
        >
          {oauthLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.33 0 3.357 2.72 1.5 6.662l3.766 3.103z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.275c0-.825-.074-1.62-.21-2.386H12v4.512h6.444a5.508 5.508 0 0 1-2.39 3.613l3.71 2.876c2.17-2 3.426-4.943 3.426-8.615z"
              />
              <path
                fill="#FBBC05"
                d="M5.266 14.235A7.077 7.077 0 0 1 4.909 12c0-.79.13-1.554.357-2.265L1.5 6.633A11.968 11.968 0 0 0 0 12c0 1.92.455 3.73 1.258 5.345l4.008-3.11z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.955-1.075 7.94-2.913l-3.71-2.876c-1.03.69-2.34 1.1-4.23 1.1-3.255 0-6.014-2.2-7-5.164L1.227 17.26A11.964 11.964 0 0 0 12 24z"
              />
            </svg>
          )}
          Continue with Google
        </Button>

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

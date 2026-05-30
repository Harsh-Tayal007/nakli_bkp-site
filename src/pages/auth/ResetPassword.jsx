import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { account } from "@/lib/appwrite";
import { motion } from "framer-motion";
import { KeyRound, ArrowLeft, Check, Loader2, Eye, EyeOff, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get("userId");
  const secret = searchParams.get("secret");
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!userId || !secret) {
      setError("Invalid recovery link. Please request a new password reset link.");
    }
  }, [userId, secret]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) { setError("Password is required"); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters"); return; }
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }

    setLoading(true);
    setError(null);

    try {
      await account.updateRecovery(userId, secret, password, confirmPassword);
      setSuccess(true);
      setTimeout(() => {
        navigate("/login");
      }, 3000);
    } catch (err) {
      setError(err?.message ?? "Failed to reset password. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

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
        {success ? (
          /* ── Success state ── */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-5"
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Check className="h-7 w-7 text-emerald-400 animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black font-heading text-emerald-500">Password Reset!</h2>
              <p className="text-sm text-muted-foreground">
                Your password has been successfully updated. Redirecting you to login...
              </p>
            </div>
          </motion.div>
        ) : !userId || !secret ? (
          /* ── Error/Invalid state ── */
          <div className="text-center space-y-6">
            <div className="mx-auto w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
              <AlertTriangle className="h-7 w-7 text-red-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black font-heading text-destructive">Invalid Link</h2>
              <p className="text-sm text-muted-foreground">
                This password recovery link is invalid or expired.
              </p>
            </div>
            <div className="pt-2">
              <Button asChild className="w-full h-11 text-base font-bold shadow-lg shadow-primary/20">
                <Link to="/forgot-password">Request New Link</Link>
              </Button>
            </div>
          </div>
        ) : (
          /* ── Form state ── */
          <>
            {/* Header */}
            <div className="text-center mb-8">
              <div className="mx-auto w-12 h-12 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center shadow-lg mb-4">
                <img src="/logo.png" alt="HailBantai" className="w-10 h-10 object-cover rounded-xl" />
              </div>
              <h1 className="text-3xl font-heading font-black text-foreground mb-2">Reset Password</h1>
              <p className="text-muted-foreground text-sm">
                Enter your new password below.
              </p>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mb-6 p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-sm text-center"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Min. 8 characters"
                    disabled={loading}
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Confirm Password
                </Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="Re-enter password"
                  disabled={loading}
                  required
                  className="h-11 bg-background text-foreground border-border focus:ring-primary"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 mt-2 text-base font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset Password"
                )}
              </Button>
            </form>

            <div className="mt-8 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground font-semibold transition-colors"
              >
                <ArrowLeft size={14} /> Back to Login
              </Link>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

export default ResetPassword;

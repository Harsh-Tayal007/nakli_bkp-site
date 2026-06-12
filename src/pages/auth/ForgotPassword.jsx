import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { functions, account } from "@/lib/appwrite";
import { getSiteUrl } from "@/utils/url";
import { motion } from "framer-motion";
import { Mail, ArrowLeft, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FUNCTION_ID = import.meta.env.VITE_APPWRITE_RECOVERY_FUNCTION_ID;

export function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) { setError("Email is required"); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email"); return; }

    setLoading(true);
    setError(null);

    try {
      let succeeded = false;

      // Try custom recovery cloud function first if ID exists
      if (FUNCTION_ID) {
        try {
          const execution = await functions.createExecution(
            FUNCTION_ID,
            JSON.stringify({ email: email.trim() }),
            false,
            "/",
            "POST"
          );

          const result = JSON.parse(execution.responseBody || "{}");
          if (result.error) throw new Error(result.error);
          succeeded = true;
        } catch (functionErr) {
          console.warn("Custom password recovery function execution failed, attempting native recovery fallback:", functionErr);
        }
      }

      // Built-in Appwrite native recovery fallback (runs automatically if function does not exist or fails)
      if (!succeeded) {
        await account.createRecovery(
          email.trim(),
          getSiteUrl() + "/reset-password"
        );
      }

      setSent(true);

      // Track reset for stats, silent failure if blocked
      try {
        navigator.sendBeacon(
          "https://unizuya-stats.harshtayal710.workers.dev/track/resend",
          JSON.stringify({ type: "password-reset" })
        );
      } catch (err) {
        console.warn("Stats beacon failed:", err);
      }
    } catch (err) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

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
        {sent ? (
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
              <h2 className="text-2xl font-black font-heading text-foreground">Check your inbox</h2>
              <p className="text-sm text-muted-foreground">
                We sent a password reset link to{" "}
                <span className="font-semibold text-foreground">{email}</span>
              </p>
            </div>
            <p className="text-xs text-muted-foreground/80 leading-relaxed">
              Didn&apos;t get it? Check your spam folder or{" "}
              <button
                onClick={() => setSent(false)}
                className="text-primary hover:underline font-bold transition"
              >
                try again
              </button>
            </p>
            <div className="pt-2">
              <Button asChild className="w-full h-11 text-base font-bold shadow-lg shadow-primary/20">
                <Link to="/login">Back to Login</Link>
              </Button>
            </div>
          </motion.div>
        ) : (
          /* ── Form state ── */
          <>
            {/* Header */}
            <div className="text-center mb-8">
              <div className="mx-auto w-12 h-12 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center shadow-lg mb-4">
                <img src="/logo.png" alt="HailBantai" className="w-10 h-10 object-cover rounded-xl" />
              </div>
              <h1 className="text-3xl font-heading font-black text-foreground mb-2">Forgot Password</h1>
              <p className="text-muted-foreground text-sm">
                Enter your email address to receive a recovery link.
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
                <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="you@example.com"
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
                    Sending link...
                  </>
                ) : (
                  "Send Reset Link"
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

export default ForgotPassword;

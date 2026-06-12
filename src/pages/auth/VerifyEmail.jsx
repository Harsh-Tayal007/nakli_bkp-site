/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { account } from "@/lib/appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { getSiteUrl } from "@/utils/url";
import { Button } from "@/components/ui/button";
import { Shield, Mail, CheckCircle, AlertTriangle, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/context/ToastContext";

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get("userId");
  const secret = searchParams.get("secret");
  const navigate = useNavigate();

  // Pull stable refs from the store — avoids stale closure issues
  const { user, checkSession } = useAuthStore();

  const [status, setStatus] = useState("loading"); // loading | verify_sent | verified | error
  const [errorMessage, setErrorMessage] = useState("");
  const [resending, setResending] = useState(false);
  const { showSuccess, showError } = useToast();

  // Guard against running the verification effect twice (React StrictMode / double-mount)
  const verificationRan = useRef(false);

  /* ─────────────────────────────────────────────────────────────
     CASE A: URL contains userId + secret  →  perform verification
     ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!userId || !secret) return;
    if (verificationRan.current) return;
    verificationRan.current = true;

    const verifyToken = async () => {
      setStatus("loading");

      try {
        // 1. Confirm the email token with Appwrite
        await account.updateVerification(userId, secret);

        // 2. At this point the user already has an active session (created at registration).
        //    Just refresh the auth store so emailVerification flag is updated.
        await checkSession();

        // 3. Clean up the one-time registration credentials — they're no longer needed
        try { localStorage.removeItem("hb_temp_creds"); } catch { /* ignore */ }

        setStatus("verified");

        // 4. After a brief success moment, send the user to Profile Settings
        //    so they can complete their profile (avatar, bio, socials).
        setTimeout(() => {
          navigate("/dashboard/settings", { replace: true });
        }, 2500);
      } catch (error) {
        // Only treat it as an error if verification itself failed.
        // A "session already active" error here would be caught above in checkSession — that's fine.
        console.error("Email verification error:", error);

        // If the token is already consumed but the session is valid, redirect anyway.
        // Appwrite returns AppwriteException code 401 for invalid/expired tokens.
        const isTokenError =
          error?.code === 401 ||
          error?.type === "user_invalid_token" ||
          error?.message?.toLowerCase().includes("token") ||
          error?.message?.toLowerCase().includes("invalid") ||
          error?.message?.toLowerCase().includes("expired");

        if (isTokenError) {
          // Check whether a valid session exists despite the token error
          // (e.g. user clicked the link a second time)
          try {
            await checkSession();
            const freshUser = useAuthStore.getState().user;
            if (freshUser?.emailVerification) {
              // Already verified — skip the error and go straight to settings
              setStatus("verified");
              setTimeout(() => navigate("/dashboard/settings", { replace: true }), 2500);
              return;
            }
          } catch { /* session also invalid; fall through to error */ }

          setStatus("error");
          setErrorMessage(
            "This verification link has already been used or has expired. " +
            "If you are already logged in, use the button below to resend a fresh link."
          );
        } else {
          setStatus("error");
          setErrorMessage(error.message || "Failed to verify email. Please try again.");
        }
      }
    };

    verifyToken();
  }, [userId, secret]); // intentionally omit checkSession/navigate — stable refs

  /* ─────────────────────────────────────────────────────────────
     CASE B: No token in URL  →  show "check your inbox" page
     ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (userId && secret) return; // handled by Case A above

    if (!user) {
      setStatus("error");
      setErrorMessage("You must be logged in to view this page or request a verification email.");
      return;
    }

    if (user.emailVerification) {
      // Already verified — send them to settings to complete profile
      navigate("/dashboard/settings", { replace: true });
      return;
    }

    setStatus("verify_sent");
  }, [userId, secret, user]);

  /* ─── Resend handler ─── */
  const handleResend = async () => {
    try {
      setResending(true);
      await account.createVerification(getSiteUrl() + "/verify-email");
      showSuccess("Verification email resent! Check your inbox (and spam folder).");
    } catch (error) {
      showError("Failed to resend: " + error.message);
    } finally {
      setResending(false);
    }
  };

  /* ─── Logout handler ─── */
  const handleLogout = async () => {
    await useAuthStore.getState().logout();
    navigate("/login", { replace: true });
  };

  /* ─────────── Render ─────────── */
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-card border border-border rounded-2xl p-8 shadow-xl relative z-10 text-center"
      >
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center shadow-lg">
            <img src="/logo.png" alt="HailBantai" className="w-12 h-12 object-cover rounded-xl" />
          </div>
        </div>

        {/* ── Loading ── */}
        {status === "loading" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black font-heading">Verifying Token</h2>
            <p className="text-muted-foreground">
              Please wait while we confirm your email address…
            </p>
            <div className="flex justify-center py-4">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
          </div>
        )}

        {/* ── Verified ── */}
        {status === "verified" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <CheckCircle className="h-12 w-12 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-black font-heading text-emerald-500">
              Email Verified!
            </h2>
            <p className="text-muted-foreground">
              Your email has been confirmed. Taking you to your profile settings to
              finish setting up your account…
            </p>
            <div className="flex justify-center pt-2">
              <Loader2 className="h-5 w-5 text-primary animate-spin" />
            </div>
          </div>
        )}

        {/* ── Verification email sent / waiting ── */}
        {status === "verify_sent" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <Mail className="h-12 w-12 text-primary" />
            </div>
            <h2 className="text-2xl font-black font-heading">Verify Your Email</h2>
            <p className="text-muted-foreground">
              A verification link was sent to{" "}
              <strong className="text-foreground">{user?.email}</strong>.
              Click the link in that email to activate your account.
            </p>
            <div className="pt-6 space-y-3">
              <Button onClick={handleResend} disabled={resending} className="w-full">
                {resending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Resending…
                  </>
                ) : (
                  "Resend Verification Email"
                )}
              </Button>
              <Button variant="outline" onClick={handleLogout} className="w-full">
                Log Out / Switch Account
              </Button>
            </div>
          </div>
        )}

        {/* ── Error ── */}
        {status === "error" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <AlertTriangle className="h-12 w-12 text-destructive" />
            </div>
            <h2 className="text-2xl font-black font-heading text-destructive">
              Verification Error
            </h2>
            <p className="text-muted-foreground">
              {errorMessage || "The verification link might be invalid or expired."}
            </p>
            <div className="pt-6 space-y-3">
              {user ? (
                <Button onClick={() => setStatus("verify_sent")} className="w-full">
                  Resend Verification Email
                </Button>
              ) : (
                <Button onClick={() => navigate("/login")} className="w-full">
                  Back to Login
                </Button>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
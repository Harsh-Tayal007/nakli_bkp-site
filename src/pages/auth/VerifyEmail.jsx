/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { account } from "@/lib/appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Shield, Mail, CheckCircle, AlertTriangle, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get("userId");
  const secret = searchParams.get("secret");
  const navigate = useNavigate();
  const { user, checkSession } = useAuthStore();

  const [status, setStatus] = useState("loading"); // loading, verify_sent, verified, error
  const [errorMessage, setErrorMessage] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    // If userId and secret are present in URL, we perform the verification action
    if (userId && secret) {
      const verifyToken = async () => {
        try {
          setStatus("loading");
          await account.updateVerification(userId, secret);
          setStatus("verified");

          // Try automatic login using cached registration credentials
          try {
            const raw = localStorage.getItem("hb_temp_creds");
            if (raw) {
              const { email, password, timestamp } = JSON.parse(raw);
              // Max age: 1 hour (3600000 ms)
              if (Date.now() - timestamp < 3600000) {
                const { login } = useAuthStore.getState();
                await login(email, password);
              }
            }
          } catch (autoLoginError) {
            console.warn("Automatic login after verification failed:", autoLoginError);
          } finally {
            try { localStorage.removeItem("hb_temp_creds"); } catch {}
          }

          // Refresh session store
          await checkSession();
          setTimeout(() => {
            navigate("/dashboard");
          }, 3000);
        } catch (error) {
          setStatus("error");
          setErrorMessage(error.message || "Failed to verify email token.");
        }
      };
      verifyToken();
    } else {
      // Just showing the "Please check your inbox" page
      if (user) {
        if (user.emailVerification) {
          navigate("/dashboard");
        } else {
          setStatus("verify_sent");
        }
      } else {
        setStatus("error");
        setErrorMessage("You must be logged in to view this page or request verification.");
      }
    }
  }, [userId, secret, user, checkSession, navigate]);

  const handleResend = async () => {
    try {
      setResending(true);
      // Trigger Appwrite native verification
      await account.createVerification(window.location.origin + "/verify-email");
      alert("Verification email has been resent to your inbox!");
    } catch (error) {
      alert("Failed to resend: " + error.message);
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    const { logout } = useAuthStore.getState();
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-card border border-border rounded-2xl p-8 shadow-xl relative z-10 text-center"
      >
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Shield className="h-8 w-8 text-primary animate-pulse" />
          </div>
        </div>

        {status === "loading" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black font-heading">Verifying Token</h2>
            <p className="text-muted-foreground">Please wait while we confirm your email address...</p>
            <div className="flex justify-center py-4">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
          </div>
        )}

        {status === "verified" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <CheckCircle className="h-12 w-12 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-black font-heading text-emerald-500">Email Verified!</h2>
            <p className="text-muted-foreground">
              Thank you! Your email has been verified. Redirecting you to the dashboard...
            </p>
          </div>
        )}

        {status === "verify_sent" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <Mail className="h-12 w-12 text-primary" />
            </div>
            <h2 className="text-2xl font-black font-heading">Verify Your Email</h2>
            <p className="text-muted-foreground">
              A verification link has been sent to your inbox <strong>{user?.email}</strong>. 
              Please click the link in the email to activate your account.
            </p>

            <div className="pt-6 space-y-3">
              <Button 
                onClick={handleResend} 
                disabled={resending} 
                className="w-full"
              >
                {resending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Resending...
                  </>
                ) : (
                  "Resend Verification Email"
                )}
              </Button>
              <Button 
                variant="outline" 
                onClick={handleLogout} 
                className="w-full"
              >
                Log Out / Switch Account
              </Button>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <AlertTriangle className="h-12 w-12 text-destructive" />
            </div>
            <h2 className="text-2xl font-black font-heading text-destructive">Verification Error</h2>
            <p className="text-muted-foreground">
              {errorMessage || "The verification link might be invalid or expired."}
            </p>
            <div className="pt-6 space-y-3">
              {user ? (
                <Button onClick={() => setStatus("verify_sent")} className="w-full">
                  Try Resending Email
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

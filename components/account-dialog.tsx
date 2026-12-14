"use client";

import { useEffect, useRef, useState } from "react";
import { KeyRound, LogOut, Mail, ShieldCheck, UserRound, X } from "lucide-react";
import { AvatarUploader } from "@/components/avatar-uploader";
import { useAppStore } from "@/components/app-providers";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup" | "reset";

export function AccountDialog() {
  const {
    accountDialogOpen, closeAuthDialog, user, cloudConfigured, cloudSyncStatus,
    activeProfile, updateProfile, signOut,
  } = useAppStore();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const activeProfileRef = useRef(activeProfile);
  const userRef = useRef(user);
  activeProfileRef.current = activeProfile;
  userRef.current = user;

  useEffect(() => {
    if (!accountDialogOpen) return;
    const profile = activeProfileRef.current;
    const currentUser = userRef.current;
    setMode("login");
    setEmail(currentUser?.email || "");
    setPassword("");
    setNewPassword("");
    setName(profile?.name || "");
    setPin("");
    setAvatarUrl(profile?.avatarUrl || "");
    setMessage("");
    setError("");
  }, [accountDialogOpen]);

  useEffect(() => {
    if (!accountDialogOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAuthDialog();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [accountDialogOpen, closeAuthDialog]);

  if (!accountDialogOpen) return null;

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Cloud accounts are not configured for this installation.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
        if (authError) throw authError;
        if (data.session) closeAuthDialog();
        else setMessage("Check your email to confirm your new account.");
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        closeAuthDialog();
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/`,
        });
        if (authError) throw authError;
        setMessage("If an account exists for that address, a password-reset link is on its way.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not complete this account request.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user?.email) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/`,
      });
      if (resetError) throw resetError;
      setMessage("If an account exists for that address, a password-reset link is on its way.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send a password-reset link.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || newPassword.length < 8) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setNewPassword("");
      setMessage("Password updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeProfile) {
      setError("Choose a profile before editing account settings.");
      return;
    }
    if (!name.trim()) {
      setError("Add a display name for this profile.");
      return;
    }
    if (pin && !/^\d{4}$/.test(pin)) {
      setError("A profile PIN must be exactly four digits.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateProfile(activeProfile.id, name, activeProfile.avatar, pin || undefined, avatarUrl);
      setPin("");
      setMessage("Profile settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function applyAvatar(url: string) {
    setAvatarUrl(url);
    if (activeProfile) await updateProfile(activeProfile.id, activeProfile.name, activeProfile.avatar, undefined, url);
  }

  async function updateEmail() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !email.trim()) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ email: email.trim() });
      if (updateError) throw updateError;
      setMessage("Check your inbox to confirm the email change.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your email.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      closeAuthDialog();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-black/75 px-4 py-6 backdrop-blur-md">
      <section role="dialog" aria-modal="true" aria-labelledby="account-dialog-title"
        className="my-auto w-full max-w-md rounded-3xl border border-white/10 bg-[#111217] p-6 shadow-2xl shadow-black/60 sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-200">
              {user ? <ShieldCheck size={18} /> : <UserRound size={18} />}
            </span>
            <h2 id="account-dialog-title" className="mt-4 text-xl font-bold text-white">
              {user ? "Account & profile" : mode === "signup" ? "Create your account" : mode === "reset" ? "Reset password" : "Sign in to Flixy"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-400">
              {user ? "Your watchlist and viewing progress sync across devices." : "Cloud sync is optional. You can keep watching locally as a guest."}
            </p>
          </div>
          <button type="button" onClick={closeAuthDialog} aria-label="Close account settings"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-500 transition hover:bg-white/[.06] hover:text-white"><X size={17} /></button>
        </div>

        {user ? (
          <div className="space-y-5">
            {activeProfile && <form onSubmit={(event) => void saveProfile(event)} className="space-y-4">
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-zinc-800 text-2xl text-white">
                  {avatarUrl ? <span className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${avatarUrl}")` }} /> : <span>{["✦", "☾", "✿", "◆", "✧"][activeProfile.avatar] || "✦"}</span>}
                </span>
                <AvatarUploader profileId={activeProfile.id} user={user} onUploaded={applyAvatar} />
              </div>
              <label className="block text-xs font-medium text-zinc-300">Profile display name
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24}
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-violet-400/50" />
              </label>
              <label className="block text-xs font-medium text-zinc-300">Four-digit profile PIN <span className="font-normal text-zinc-500">· optional, leave blank to keep current</span>
                <input value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  inputMode="numeric" autoComplete="new-password" maxLength={4} placeholder="Set a profile lock"
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm tracking-[.35em] text-white outline-none placeholder:tracking-normal focus:border-violet-400/50" />
              </label>
              <button disabled={busy} className="h-10 rounded-xl bg-violet-500 px-4 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50">
                {busy ? "Saving…" : "Save profile"}
              </button>
            </form>}

            <div className="border-t border-white/[.08] pt-4">
              <label className="block text-xs font-medium text-zinc-300">Account email
                <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-violet-400/50" />
              </label>
              {email.trim() !== user.email && <button type="button" disabled={busy} onClick={() => void updateEmail()}
                className="mt-3 flex items-center gap-2 text-xs font-medium text-violet-200 hover:text-white disabled:opacity-50"><Mail size={14} /> Update email</button>}
              <p role="status" className="mt-3 break-words text-[11px] text-zinc-500">{cloudSyncStatus || "Cloud sync is ready."}</p>
            </div>
            <div className="flex items-end gap-2 border-t border-white/[.08] pt-4">
              <label className="min-w-0 flex-1 text-xs font-medium text-zinc-300">New password
                <input type="password" autoComplete="new-password" minLength={8} value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 8 characters"
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-violet-400/50" />
              </label>
              <button type="button" disabled={busy || newPassword.length < 8} onClick={() => void changePassword()}
                className="h-11 shrink-0 rounded-xl border border-white/10 px-3 text-xs font-medium text-zinc-200 transition hover:bg-white/[.06] disabled:opacity-40">Change</button>
            </div>
            <div className="flex items-center justify-between border-t border-white/[.08] pt-4">
              <button type="button" onClick={() => void resetPassword()}
                className="flex items-center gap-2 text-xs text-zinc-400 hover:text-white"><KeyRound size={14} /> Reset password</button>
              <button type="button" disabled={busy} onClick={() => void handleSignOut()}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-400 transition hover:bg-white/[.06] hover:text-white"><LogOut size={14} /> Sign out</button>
            </div>
          </div>
        ) : (
          <>
            {!cloudConfigured && <p role="status" className="mb-4 rounded-xl border border-amber-300/15 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100/80">
              Cloud accounts need the Supabase URL and anon key in this installation’s environment. Guest mode remains available.
            </p>}
            <form onSubmit={(event) => void submitAuth(event)} className="space-y-3">
              <label className="block text-xs font-medium text-zinc-300">Email
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-violet-400/50" />
              </label>
              {mode !== "reset" && <label className="block text-xs font-medium text-zinc-300">Password
                <input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password} onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-violet-400/50" />
              </label>}
              {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>}
              {message && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{message}</p>}
              <button disabled={busy || !cloudConfigured}
                className="h-11 w-full rounded-xl bg-violet-500 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white disabled:opacity-100">
                {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
              </button>
            </form>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <button type="button" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); setMessage(""); }}
                className="text-zinc-400 hover:text-white">{mode === "signup" ? "Already have an account? Sign in" : "Create an account"}</button>
              {mode !== "reset" && mode === "login" && <button type="button" onClick={() => { setMode("reset"); setError(""); setMessage(""); }}
                className="text-zinc-500 hover:text-violet-200">Forgot password?</button>}
              {mode === "reset" && <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); }}
                className="text-zinc-500 hover:text-violet-200">Back to sign in</button>}
            </div>
            <button type="button" onClick={closeAuthDialog} className="mt-5 h-10 w-full rounded-xl border border-white/10 text-xs font-medium text-zinc-300 transition hover:bg-white/[.05] hover:text-white">
              Continue as Guest (Local Only)
            </button>
          </>
        )}
        {user && error && <p role="alert" className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>}
        {user && message && <p role="status" className="mt-4 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{message}</p>}
      </section>
    </div>
  );
}

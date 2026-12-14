"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Crown, LockKeyhole, Plus, ShieldCheck, Trash2, UserRound, X } from "lucide-react";
import { useAppStore, type UserProfile } from "@/components/app-providers";

const avatars = [
  { icon: "✦", gradient: "from-violet-500 to-indigo-700" },
  { icon: "☾", gradient: "from-blue-500 to-cyan-700" },
  { icon: "✿", gradient: "from-rose-500 to-pink-700" },
  { icon: "◆", gradient: "from-amber-400 to-orange-700" },
  { icon: "✧", gradient: "from-emerald-400 to-teal-700" },
];

type View = "profiles" | "manage" | "create" | "unlock" | "edit" | "reset";

function Avatar({ profile, size = "h-16 w-16" }: { profile: Pick<UserProfile, "avatar" | "avatarUrl">; size?: string }) {
  const preset = avatars[profile.avatar] || avatars[0];
  return <span className={`${size} ${profile.avatarUrl ? "bg-cover bg-center" : `grid place-items-center bg-gradient-to-br ${preset.gradient} text-2xl font-semibold text-white`} grid shrink-0 rounded-2xl shadow-lg`}
    style={profile.avatarUrl ? { backgroundImage: `url("${profile.avatarUrl}")` } : undefined}>
    {!profile.avatarUrl && preset.icon}
  </span>;
}

export function ProfileGate() {
  const {
    profiles, activeProfile, hydrated, profileDialogOpen, profileDialogMode, closeProfileSwitcher,
    createProfile, selectProfile, updateProfile, clearProfilePin, deleteProfile,
  } = useAppStore();
  const [view, setView] = useState<View>("profiles");
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(0);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const visible = hydrated && (!activeProfile || profileDialogOpen);

  useEffect(() => {
    if (!visible) return;
    setView(profiles.length ? profileDialogMode : "create");
    setSelected(null);
    setError("");
    setPin("");
  }, [profileDialogMode, profileDialogOpen, visible, profiles.length]);

  function startCreate() {
    setSelected(null);
    setName("");
    setAvatar(0);
    setPin("");
    setError("");
    setView("create");
  }

  function startEdit(profile: UserProfile) {
    setSelected(profile);
    setName(profile.name);
    setAvatar(profile.avatar);
    setPin("");
    setError("");
    setView("edit");
  }

  async function chooseProfile(profile: UserProfile) {
    setError("");
    setPin("");
    if (profile.pinHash) {
      setSelected(profile);
      setView("unlock");
      return;
    }
    await selectProfile(profile.id);
  }

  async function submitPin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || pin.length !== 4) return;
    setSaving(true);
    setError("");
    try {
      const unlocked = await selectProfile(selected.id, pin);
      if (!unlocked) setError("That PIN didn’t match. Try again or reset the local lock.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not verify this PIN.");
    } finally {
      setSaving(false);
      setPin("");
    }
  }

  async function submitProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Add a name for this profile.");
      return;
    }
    if (pin && !/^\d{4}$/.test(pin)) {
      setError("A profile PIN must be exactly four digits.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (view === "create") {
        await createProfile(trimmed, avatar, pin || undefined);
        if (activeProfile) setView("profiles");
      } else if (selected) {
        await updateProfile(selected.id, trimmed, avatar, pin || undefined);
        setView("manage");
      }
      setPin("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this profile.");
    } finally {
      setSaving(false);
    }
  }

  function resetPin() {
    if (!selected) return;
    clearProfilePin(selected.id);
    setError("");
    setPin("");
    setView("profiles");
  }

  function removeProfile(profile: UserProfile) {
    if (profiles.length <= 1) return;
    if (window.confirm(`Delete ${profile.name} and its local watchlist and viewing history? This cannot be undone.`)) {
      deleteProfile(profile.id);
      setView("manage");
    }
  }

  return (
    <AnimatePresence>
      {visible && <motion.div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-[#07070a]/90 px-4 py-8 backdrop-blur-xl"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.section role="dialog" aria-modal="true" aria-labelledby="profile-title"
          initial={{ opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative my-auto w-full max-w-3xl rounded-[28px] border border-white/10 bg-[#111217]/95 p-6 shadow-2xl shadow-black/60 sm:p-9">
          {activeProfile && <button onClick={closeProfileSwitcher} aria-label="Close profiles" className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"><X size={18} /></button>}
          <div className="mb-8 text-center">
            <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[.04] text-violet-300"><UserRound size={22} /></span>
            <h1 id="profile-title" className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {view === "unlock" ? `Welcome back, ${selected?.name}` : view === "create" ? "Create a profile" : view === "edit" ? "Edit profile" : view === "reset" ? "Reset profile PIN?" : view === "manage" ? "Manage profiles" : "Who’s watching?"}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {view === "unlock" ? "Enter the four-digit PIN to open this profile." : view === "reset" ? "Resetting removes this local lock without recovering the old PIN." : "Profiles keep separate watchlists and viewing progress."}
            </p>
          </div>

          {view === "profiles" && <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {profiles.map((profile) => <button key={profile.id} onClick={() => void chooseProfile(profile)}
                className="group flex flex-col items-center gap-3 rounded-2xl border border-transparent p-3 transition hover:border-white/10 hover:bg-white/[.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
                <span className="relative">
                  <Avatar profile={profile} size="h-[76px] w-[76px]" />
                  {profile.pinHash && <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border border-[#111217] bg-zinc-800 text-zinc-300"><LockKeyhole size={12} /></span>}
                </span>
                <span className="max-w-full truncate text-sm font-medium text-zinc-200 group-hover:text-white">{profile.name}</span>
              </button>)}
              {profiles.length < 5 && <button onClick={startCreate} className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 p-3 text-zinc-400 transition hover:border-violet-400/40 hover:bg-violet-400/[.04] hover:text-white">
                <span className="grid h-[76px] w-[76px] place-items-center rounded-2xl bg-white/[.04]"><Plus size={25} /></span>
                <span className="text-sm font-medium">Add profile</span>
              </button>}
            </div>
            <div className="mt-7 flex justify-center">
              {profiles.length > 0 && <button onClick={() => setView("manage")} className="rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[.05] hover:text-white">Manage profiles</button>}
            </div>
          </>}

          {view === "manage" && <div className="space-y-2">
            {profiles.map((profile) => <div key={profile.id} className="flex items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.025] p-3">
              <Avatar profile={profile} size="h-11 w-11 rounded-xl text-lg" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{profile.name}{profile.pinHash && <LockKeyhole className="ml-2 inline text-zinc-500" size={13} />}</span>
              <button onClick={() => startEdit(profile)} className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[.06]">Edit</button>
              <button onClick={() => removeProfile(profile)} disabled={profiles.length <= 1} aria-label={`Delete ${profile.name}`}
                className="grid h-9 w-9 place-items-center rounded-lg text-zinc-500 transition hover:bg-red-400/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={15} /></button>
            </div>)}
            <div className="flex justify-between pt-4">
              <button onClick={() => setView("profiles")} className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:text-white">Back</button>
              {profiles.length < 5 && <button onClick={startCreate} className="flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-400"><Plus size={15} /> Add profile</button>}
            </div>
          </div>}

          {(view === "create" || view === "edit") && <form onSubmit={(event) => void submitProfile(event)} className="mx-auto max-w-md">
            <label className="block text-xs font-semibold text-zinc-400">Display name
              <input autoFocus maxLength={24} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex"
                className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/30 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />
            </label>
            <p className="mb-2 mt-5 text-xs font-semibold text-zinc-400">Choose an avatar</p>
            <div className="flex justify-between gap-2">
              {avatars.map((preset, index) => <button type="button" key={preset.icon} aria-label={`Avatar ${index + 1}`} onClick={() => setAvatar(index)}
                className={`grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${preset.gradient} text-lg text-white ring-offset-2 ring-offset-[#111217] transition ${avatar === index ? "ring-2 ring-violet-300" : "opacity-60 hover:opacity-100"}`}>{preset.icon}</button>)}
            </div>
            <label className="mt-5 block text-xs font-semibold text-zinc-400">Four-digit PIN <span className="font-normal text-zinc-600">· optional</span>
              <input value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder={view === "edit" && selected?.pinHash ? "Leave blank to keep current PIN" : "Set a PIN"}
                className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/30 px-4 text-sm tracking-[.4em] text-white outline-none placeholder:tracking-normal placeholder:text-zinc-600 focus:border-violet-400/50" />
            </label>
            {view === "edit" && selected?.pinHash && <button type="button" onClick={() => setView("reset")} className="mt-3 flex items-center gap-2 text-xs text-zinc-500 hover:text-violet-200"><ShieldCheck size={14} /> Forgot PIN? Reset the local lock</button>}
            {error && <p role="alert" className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>}
            <div className="mt-7 flex justify-between">
              <button type="button" onClick={() => setView(profiles.length ? "profiles" : "create")} className="rounded-lg px-4 py-2 text-sm text-zinc-400 hover:text-white">Cancel</button>
              <button disabled={saving} className="flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50">
                <Check size={15} /> {saving ? "Saving…" : view === "create" ? "Create profile" : "Save changes"}
              </button>
            </div>
          </form>}

          {view === "unlock" && <form onSubmit={(event) => void submitPin(event)} className="mx-auto max-w-xs text-center">
            <div key={error} className={error ? "animate-[profile-shake_.32s_ease-in-out]" : ""}>
              <input autoFocus aria-label="Four-digit profile PIN" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4}" maxLength={4} placeholder="••••"
                className="h-14 w-full rounded-xl border border-white/10 bg-black/30 text-center text-xl tracking-[.75em] text-white outline-none placeholder:text-zinc-700 focus:border-violet-400/50" />
            </div>
            {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
            <button disabled={saving || pin.length !== 4} className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-40">{saving ? "Checking…" : "Unlock profile"}</button>
            <button type="button" onClick={() => setView("reset")} className="mt-4 text-xs text-zinc-500 hover:text-violet-200">Forgot PIN? Reset this local lock</button>
            <button type="button" onClick={() => setView("profiles")} className="mt-5 block w-full text-xs text-zinc-600 hover:text-white">Choose another profile</button>
          </form>}

          {view === "reset" && <div className="mx-auto max-w-sm text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-300"><ShieldCheck size={22} /></span>
            <p className="mt-4 text-sm leading-6 text-zinc-300">Because profiles are stored only on this device, there’s no account recovery. Resetting removes the PIN protecting <strong className="text-white">{selected?.name}</strong>; its watchlist and history remain.</p>
            <div className="mt-6 flex justify-center gap-3">
              <button onClick={() => setView(selected?.pinHash ? "unlock" : "profiles")} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/[.05]">Keep PIN</button>
              <button onClick={resetPin} className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400">Reset PIN</button>
            </div>
          </div>}

          {activeProfile && view === "profiles" && <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-600"><Crown size={12} /> Current profile: {activeProfile.name}</p>}
        </motion.section>
      </motion.div>}
    </AnimatePresence>
  );
}

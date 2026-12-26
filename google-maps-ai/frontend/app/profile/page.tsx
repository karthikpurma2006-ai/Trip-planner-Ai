"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, refreshUser, notify } = useAuth();

  const [fullName, setFullName] = useState("");
  const [homeCity, setHomeCity] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
      return;
    }
    if (user) {
      setFullName(user.full_name || "");
      setHomeCity(user.profile?.home_city || "Bengaluru");
      setPhone(user.profile?.phone || "");
      setBio(user.profile?.bio || "");
    }
  }, [loading, router, user]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({ full_name: fullName, home_city: homeCity, phone, bio }),
      });
      await refreshUser();
      notify("Profile updated successfully!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiFetch("/api/auth/password", {
        method: "PUT",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      notify("Password changed successfully!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not change password.", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading || !user) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#247BA0]">
          Traveler Settings
        </span>
        <h1 className="text-3xl font-extrabold text-[#142B3B] tracking-tight mt-0.5">
          Account &amp; Profile
        </h1>
        <p className="text-sm text-[#718096] mt-1">
          Update your traveler profile and manage account security.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleProfileSave} className="surface-card p-6 space-y-4">
          <h2 className="font-bold text-[#142B3B] flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-[#247BA0]" /> Profile Details
          </h2>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>Full Name</span>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="input-field"
            />
          </label>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>Home City</span>
            <input
              value={homeCity}
              onChange={(e) => setHomeCity(e.target.value)}
              className="input-field"
            />
          </label>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>Phone</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="input-field"
            />
          </label>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>Travel Bio</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              placeholder="Road trips, coffee estates, and mountain highways..."
              className="input-field"
            />
          </label>

          <button type="submit" disabled={savingProfile} className="btn-secondary">
            <Save className="w-4 h-4" />
            {savingProfile ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="surface-card p-6 space-y-4 self-start">
          <h2 className="font-bold text-[#142B3B] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#4C9A78]" /> Change Password
          </h2>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>Current Password</span>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
            />
          </label>

          <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
            <span>New Password (min 6 chars)</span>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
            />
          </label>

          <button type="submit" disabled={savingPassword} className="btn-primary">
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSettings } from "@/components/dipp/account-settings";
import { NotificationSettings } from "@/components/dipp/notification-settings";
import { PageSkeleton } from "@/components/dipp/page-skeleton";
import { ProfileForm } from "@/components/dipp/profile-form";
import { getAccountCounts, getProfile } from "@/lib/data";

export const metadata: Metadata = { title: "Profile and settings" };

export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-[712px] flex-col gap-6">
      <h1 className="text-heading font-semibold">Profile and settings</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Profile />
      </Suspense>
    </div>
  );
}

async function Profile() {
  const [profile, counts] = await Promise.all([getProfile(), getAccountCounts()]);
  return (
    <>
      <ProfileForm name={profile.name} email={profile.email} />
      <NotificationSettings initial={profile} email={profile.email} />
      <AccountSettings lists={counts.lists} items={counts.items} />
    </>
  );
}

"use client";

import Link from "next/link";
import { signOut } from "@/app/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/initials";

export function AccountMenu({ name, email }: { name: string | null; email: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        className="size-11 rounded-control border-2 brand-ring text-body font-semibold text-ink"
      >
        {initials(name, email)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-65">
        <DropdownMenuLabel className="mb-1 flex flex-col gap-0.5 border-b border-hairline px-3.5 pt-2.5 pb-3">
          {name && <span className="truncate text-body font-semibold text-ink">{name}</span>}
          <span className="truncate">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="no-underline">
            Profile and settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => signOut()}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

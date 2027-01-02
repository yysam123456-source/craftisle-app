"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Icons } from "@/components/shared/icons";

interface UserAuthFormProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: string;
}

/** 只接受站内相对路径，避免 ?from=https://evil 这种开放重定向。 */
function safeCallback(from: string | null | undefined): string {
  if (from && from.startsWith("/") && !from.startsWith("//")) return from;
  return "/my";
}

/**
 * 2027-01-02（B1 账号安全）：删除邮箱免密登录表单。
 *
 * 旧实现 `signIn("credentials", { email, password: "demo" })` 后端只认邮箱、不校验密码，
 * 任何邮箱都能拿到会话（实测 authtest-probe@example.invalid 可登录）——
 * 收藏同步、账号资料都建立在这个口子上，不能再用。
 * 现在只剩 Google OAuth 一个入口（provider 已在 auth.ts 里删掉 Credentials）。
 */
export function UserAuthForm({ className, type, ...props }: UserAuthFormProps) {
  const [isGoogleLoading, setIsGoogleLoading] = React.useState<boolean>(false);
  const searchParams = useSearchParams();

  return (
    <div className={cn("grid gap-4", className)} {...props}>
      <button
        type="button"
        className={cn(
          buttonVariants({ variant: "default" }),
          "inline-flex w-full items-center justify-center",
        )}
        onClick={() => {
          setIsGoogleLoading(true);
          signIn("google", {
            callbackUrl: safeCallback(searchParams?.get("from")),
          });
        }}
        disabled={isGoogleLoading}
      >
        {isGoogleLoading ? (
          <Icons.spinner className="mr-2 size-4 animate-spin" />
        ) : (
          <Icons.google className="mr-2 size-4" />
        )}
        Continue with Google
      </button>
      <p className="text-center text-xs text-muted-foreground">
        {type === "register"
          ? "Signing up uses your Google account — no password to remember."
          : "No account needed to use any tool. Signing in only syncs favourites across devices."}
      </p>
    </div>
  );
}

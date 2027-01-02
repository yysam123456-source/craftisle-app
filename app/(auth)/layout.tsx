"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface AuthLayoutProps {
  children: React.ReactNode;
}

/**
 * 2027-01-02：登录 / 注册页改为可静态导出（之前被 build-static 的 EXCLUDE 排除，
 * 线上 /login /register 直接 404，/favorites 的「Sign in with Google」点过去就是死链）。
 * 静态导出不能做服务端 redirect，于是把「已登录用户跳走」挪到客户端：
 * 读一次 /api/auth/session（Pages Functions 的 auth-edge 提供），有会话就送他去 /my。
 */
export default function AuthLayout({ children }: AuthLayoutProps) {
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((session) => {
        if (!alive || !session?.user) return;
        router.replace("/my");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);

  return <div className="min-h-screen">{children}</div>;
}

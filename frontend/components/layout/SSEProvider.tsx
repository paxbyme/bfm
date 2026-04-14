"use client";

import { useSSE } from "@/hooks/useSSE";

interface SSEProviderProps {
  token: string | undefined;
  companyId: string | undefined;
  children: React.ReactNode;
}

export default function SSEProvider({ token, companyId, children }: SSEProviderProps) {
  useSSE(token, companyId);
  return <>{children}</>;
}

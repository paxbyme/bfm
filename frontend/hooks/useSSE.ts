"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export function useSSE(token: string | undefined, companyId: string | undefined) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!token || !companyId) return;

    const url = `${API_URL}/api/v1/stream`;
    const es = new EventSource(url + `?token=${encodeURIComponent(token)}`);
    eventSourceRef.current = es;

    es.addEventListener("transaction", () => {
      // Invalidate transaction queries to trigger refetch
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    });

    es.addEventListener("transaction_updated", () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    });

    es.addEventListener("transaction_deleted", () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    });

    es.onerror = () => {
      // Auto-reconnects via EventSource
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [token, companyId, queryClient]);
}

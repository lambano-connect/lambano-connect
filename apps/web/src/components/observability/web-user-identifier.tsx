"use client";

import { useEffect } from "react";
import { identifyWebUser } from "@/lib/observability/posthog-web";

export function WebUserIdentifier({ userId }: { userId: string }) {
  useEffect(() => {
    if (userId) {
      identifyWebUser(userId);
    }
  }, [userId]);

  return null;
}

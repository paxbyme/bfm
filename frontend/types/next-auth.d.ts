import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      bizflowToken?: string;
      userId?: string;
      companyId?: string;
      role?: string;
      needsOnboarding?: boolean;
      googleId?: string;
      pendingEmail?: string;
      pendingName?: string;
      pendingAvatar?: string;
    };
  }
}

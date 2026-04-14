import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google") return false;
      return true;
    },
    async jwt({ token, account, user }) {
      if (account?.provider === "google" && user) {
        // Exchange Google OAuth for BizFlow JWT
        try {
          const res = await fetch(`${API_URL}/api/v1/auth/google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              googleId: account.providerAccountId,
              email: user.email,
              name: user.name,
              avatarUrl: user.image,
            }),
          });
          const data = await res.json();

          if (res.status === 202) {
            // Needs onboarding
            token.needsOnboarding = true;
            token.googleId = account.providerAccountId;
            token.pendingEmail = user.email;
            token.pendingName = user.name;
            token.pendingAvatar = user.image;
          } else if (res.ok) {
            token.bizflowToken = data.token;
            token.userId = data.userId;
            token.companyId = data.companyId;
            token.role = data.role;
            token.needsOnboarding = false;
          }
        } catch (err) {
          console.error("Auth error:", err);
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.bizflowToken = token.bizflowToken as string | undefined;
      session.user.userId = token.userId as string | undefined;
      session.user.companyId = token.companyId as string | undefined;
      session.user.role = token.role as string | undefined;
      session.user.needsOnboarding = token.needsOnboarding as boolean | undefined;
      session.user.googleId = token.googleId as string | undefined;
      session.user.pendingEmail = token.pendingEmail as string | undefined;
      session.user.pendingName = token.pendingName as string | undefined;
      session.user.pendingAvatar = token.pendingAvatar as string | undefined;
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});

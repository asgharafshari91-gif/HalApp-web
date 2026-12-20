export type QrAuthMethod = "email" | "sms";
type Identity = {
  email?: string | null;
  email_confirmed_at?: string | null;
  phone?: string | null;
  phone_confirmed_at?: string | null;
  app_metadata?: { provider?: unknown };
  factors?: { status?: string }[];
  banned_until?: string | null;
  is_anonymous?: boolean;
};

// Only Auth-verified identities are eligible. Never use profile or user metadata
// for the recipient; phone-first accounts always use the additional SMS step.
export function qrAuthMethod(user: Identity): QrAuthMethod | null {
  if (user.is_anonymous || user.factors?.some(f => f.status === "verified") ||
      (user.banned_until && Date.parse(user.banned_until) > Date.now())) return null;
  const phone = !!(user.phone && user.phone_confirmed_at);
  const email = !!(user.email && user.email_confirmed_at);
  if (phone && user.app_metadata?.provider === "phone") return "sms";
  if (email) return "email";
  return phone ? "sms" : null;
}

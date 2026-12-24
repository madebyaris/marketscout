export const COMPLIANCE_NOTICE =
  "MarketScout is a research and qualification workbench. B2B contact enrichment is limited to public corporate/work emails and public professional profiles. B2C mode keeps aggregated pain points, public community URLs, and public handles only. Personal phone numbers and private consumer emails are out of scope. There is no automated outreach, spam, or DM blaster — export is human-in-the-loop.";

export const COMPLIANCE_POINTS = [
  "Indonesia UU PDP No. 27/2022: process personal data only with a lawful basis, purpose limitation, and respect for data-subject rights. Do not scrape or store private personal emails or phone numbers of Indonesian B2C consumers without explicit consent.",
  "GDPR Art. 6 and ePrivacy: unsolicited electronic marketing to B2C natural persons generally needs prior consent. B2B corporate subscribers still require a balancing test and an easy opt-out.",
  "B2B mode uses public work emails and professional profiles only. Personal-email and phone-finder tools are blocked from default workflows.",
  "B2C mode stores aggregated pain points, buying triggers, public URLs, and public handles — never private consumer contact details.",
  "MarketScout does not send email, DMs, or bulk outreach. Humans review exports before any contact.",
] as const;

export const BLOCKED_TOOL_IDS = [
  "tap.people.email.find.personal",
  "tap.people.phone.find",
  "enrichlayer.contacts.personal-phone",
] as const;

export function isBlockedTool(toolId: string): boolean {
  return (BLOCKED_TOOL_IDS as readonly string[]).includes(toolId);
}

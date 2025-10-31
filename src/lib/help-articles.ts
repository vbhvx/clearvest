export interface HelpArticle {
  id: string;
  title: string;
  category: 'Getting started' | 'Goals and planning' | 'Portfolio and orders' | 'Account and security' | 'Billing' | 'Privacy';
  body: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  { id: 'first-goal', category: 'Getting started', title: 'Create your first goal', body: 'Open Goals and choose New goal. Name it, set the target amount and date, and add what you have saved and what you plan to contribute each month. Clearvest stores a baseline scenario and shows the formula behind it.' },
  { id: 'checklist', category: 'Getting started', title: 'What is the Get started checklist?', body: 'It lists the steps that get you to a first plan: finish your profile, verify your email, create a goal, compare a scenario, preview a sandbox order, review consents and create an API key. Each item ticks itself when the data exists.' },
  { id: 'formula', category: 'Goals and planning', title: 'Where do the numbers come from?', body: 'Every projection shows its formula, the inflation rate and the return you assumed. Results are deterministic estimates from your inputs, not forecasts or guarantees.' },
  { id: 'scenarios', category: 'Goals and planning', title: 'Comparing scenarios', body: 'Open a goal or the Planner, change the monthly contribution, horizon, return or inflation, and save the result as a scenario. Your plan limits how many scenarios you can keep; see Billing.' },
  { id: 'sandbox', category: 'Portfolio and orders', title: 'Are orders real?', body: 'No. Orders are paper-trading simulations in a sandbox. Live brokerage is switched off on the server in line with SEBI broker rules, whatever plan you are on. Nothing is sent to a real broker and no money moves.' },
  { id: 'provenance', category: 'Portfolio and orders', title: 'Holdings and data provenance', body: 'Holdings are labelled by source: simulated demo data or values you entered yourself. Market data is simulated unless a licensed feed is configured.' },
  { id: 'verify-email', category: 'Account and security', title: 'Verify your email', body: 'Open the link in the verification email (in development it is shown at /dev/mail). Verification does not block the app, but API keys and emailed codes need it. Use the banner in the app to resend the link.' },
  { id: 'two-factor', category: 'Account and security', title: 'Turn on two-factor sign-in', body: 'Open Security. Add an authenticator app and save the ten recovery codes, or turn on emailed codes (needs a verified email). Two-factor is never required at sign-up.' },
  { id: 'sessions', category: 'Account and security', title: 'Sessions and API keys', body: 'Security lists every signed-in device; revoke any of them. API keys are shown once when created, work as Authorization: Bearer cv_..., and stop when revoked or when the account is deactivated.' },
  { id: 'forgot', category: 'Account and security', title: 'I forgot my password', body: 'Use Forgot password on the sign-in page. The link works once for an hour and signs you out everywhere when you set a new password.' },
  { id: 'deactivate-delete', category: 'Account and security', title: 'Deactivate or delete my account', body: 'Both are in Settings and need your password. Deactivation signs you out everywhere and stops API keys but keeps your data; signing in offers to reactivate. Deletion permanently removes the account and its data and cannot be undone.' },
  { id: 'plans', category: 'Billing', title: 'How plans work', body: 'Free, Plus and Pro differ only by usage limits (goals, scenarios, sandbox orders a month and API keys). Billing is simulated: cards are checked and only the last four digits are kept, invoices are records, and no money moves.' },
  { id: 'cancel', category: 'Billing', title: 'Change or cancel a plan', body: 'In Billing, upgrade or downgrade at any time (a downgrade is refused while your usage is above the lower limits), or cancel at period end and resume before it ends.' },
  { id: 'dpdp', category: 'Privacy', title: 'Consents and your data (DPDP)', body: 'Privacy and DPDP lists your consents by purpose; withdraw any time. You can export your data instantly or file a deletion request.' },
];

export function searchArticles(query: string): HelpArticle[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return HELP_ARTICLES;
  return HELP_ARTICLES.filter((a) => {
    const text = `${a.title} ${a.category} ${a.body}`.toLowerCase();
    return terms.every((t) => text.includes(t));
  });
}

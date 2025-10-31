export type PlanKey = 'free' | 'plus' | 'pro';
export type LimitKey = 'goals' | 'scenarios' | 'orders' | 'apiKeys';

export interface Plan {
  key: PlanKey;
  name: string;
  /** Simulated monthly price in paise (Rs 1 = 100 paise). No money ever moves. */
  pricePaise: number;
  blurb: string;
  /** null means unlimited. `orders` counts sandbox orders per calendar month. Usage limits only, never feature gates. */
  limits: Record<LimitKey, number | null>;
  features: string[];
}

export const PLANS: Record<PlanKey, Plan> = {
  free: {
    key: 'free', name: 'Free', pricePaise: 0,
    blurb: 'Plan your own goals with transparent formulas.',
    limits: { goals: 3, scenarios: 10, orders: 20, apiKeys: 1 },
    features: ['3 active goals', '10 saved scenarios', '20 sandbox orders a month', '1 API key', 'Explore, assistant and privacy tools'],
  },
  plus: {
    key: 'plus', name: 'Plus', pricePaise: 19900,
    blurb: 'For a household planning several goals.',
    limits: { goals: 10, scenarios: 60, orders: 100, apiKeys: 5 },
    features: ['10 active goals', '60 saved scenarios', '100 sandbox orders a month', '5 API keys', 'Simulated billing, no real charge'],
  },
  pro: {
    key: 'pro', name: 'Pro', pricePaise: 49900,
    blurb: 'No planning limits, plus automation through the API.',
    limits: { goals: null, scenarios: null, orders: null, apiKeys: 25 },
    features: ['Unlimited goals', 'Unlimited scenarios', 'Unlimited sandbox orders', '25 API keys', 'Priority support'],
  },
};

export const PLAN_ORDER: PlanKey[] = ['free', 'plus', 'pro'];

export function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === 'string' && v in PLANS;
}

export const planOf = (key: string): Plan => (isPlanKey(key) ? PLANS[key] : PLANS.free);

export const LIMIT_LABEL: Record<LimitKey, string> = {
  goals: 'active goals',
  scenarios: 'saved scenarios',
  orders: 'sandbox orders this month',
  apiKeys: 'API keys',
};

/** Pure check used by the services and the unit tests. */
export function withinLimit(plan: PlanKey, key: LimitKey, current: number): boolean {
  const max = PLANS[plan].limits[key];
  return max === null || current < max;
}

export const formatPrice = (paise: number) => (paise === 0 ? 'Rs 0' : `Rs ${paise / 100}`);

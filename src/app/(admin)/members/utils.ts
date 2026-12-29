import type { Plan } from './types';

/** Plano que já vem marcado ao cadastrar/renovar. */
export function defaultPlanId(plans: Plan[], lastPlanId: string | null | undefined): string {
  if (lastPlanId && plans.some((p) => p.id === lastPlanId)) return lastPlanId;
  const mensal = plans.find((p) => p.name.trim().toLowerCase() === 'mensal');
  return mensal?.id ?? plans[0]?.id ?? '';
}

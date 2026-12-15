/** Shape returned for any user reference. Never exposes passwordHash. */
export function publicUser<T extends Record<string, unknown> | null | undefined>(user: T) {
  if (!user) return null;
  const { id, name, email, role, isActive, createdAt, updatedAt } = user as Record<string, unknown>;
  return { id, name, email, role, isActive, createdAt, updatedAt };
}

export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Prisma Decimal -> plain number so the API contract stays numeric camelCase JSON. */
export function dealOut<T extends Record<string, unknown>>(deal: T): T {
  if (deal && deal.value !== undefined && deal.value !== null) {
    return { ...deal, value: Number(deal.value) };
  }
  return deal;
}

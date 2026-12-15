import { UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const passwordHash = bcrypt.hashSync('Rep123!', 4);
  const dbUser = {
    id: 'user-1',
    name: 'Demo Rep',
    email: 'rep@crm.local',
    passwordHash,
    role: Role.SALES_REPRESENTATIVE,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function makeService(user: typeof dbUser | null) {
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue(user) } };
    const jwt = { signAsync: jest.fn().mockResolvedValue('signed-token') };
    return { service: new AuthService(prisma as never, jwt as never), prisma, jwt };
  }

  it('logs in with correct credentials and returns { accessToken, user } without passwordHash', async () => {
    const { service, jwt } = makeService(dbUser);
    const result = await service.login({ email: 'Rep@CRM.local', password: 'Rep123!' });
    expect(result.accessToken).toBe('signed-token');
    expect(result.user).toMatchObject({ id: 'user-1', email: 'rep@crm.local', role: Role.SALES_REPRESENTATIVE });
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'user-1', role: Role.SALES_REPRESENTATIVE }),
    );
  });

  it('rejects a wrong password', async () => {
    const { service } = makeService(dbUser);
    await expect(service.login({ email: 'rep@crm.local', password: 'wrong' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an unknown email with the same generic error', async () => {
    const { service } = makeService(null);
    await expect(service.login({ email: 'nobody@crm.local', password: 'Rep123!' })).rejects.toThrow(
      'Invalid email or password',
    );
  });

  it('rejects a deactivated account even with the correct password', async () => {
    const { service } = makeService({ ...dbUser, isActive: false });
    await expect(service.login({ email: 'rep@crm.local', password: 'Rep123!' })).rejects.toThrow(
      /deactivated/,
    );
  });

  it('logout returns a confirmation message', () => {
    const { service } = makeService(dbUser);
    expect(service.logout()).toEqual({ message: 'Logged out successfully' });
  });
});

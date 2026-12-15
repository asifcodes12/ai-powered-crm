import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { publicUser } from '../common/mappers';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    // Same message for unknown email and wrong password (no account enumeration).
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('This account has been deactivated');
    }
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    return { accessToken, user: publicUser(user) };
  }

  /** JWTs are stateless: logout is a client-side token discard; endpoint kept for the API contract. */
  logout() {
    return { message: 'Logged out successfully' };
  }

  async me(user: AuthUser) {
    const fresh = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!fresh || !fresh.isActive) throw new UnauthorizedException('Account is not active');
    return publicUser(fresh);
  }
}

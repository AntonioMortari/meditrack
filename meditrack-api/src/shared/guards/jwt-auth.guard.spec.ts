import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard temporary passwords', () => {
  const context = {
    getHandler: () => 'handler',
    getClass: () => 'controller',
  } as any;
  it('blocks temporary passwords on normal routes', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    expect(() =>
      guard.handleRequest(null, { mustChangePassword: true }, null, context),
    ).toThrow(ForbiddenException);
  });
  it('allows explicitly marked routes and normal accounts', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    const user = { mustChangePassword: true };
    expect(guard.handleRequest(null, user, null, context)).toBe(user);
    expect(
      guard.handleRequest(null, { mustChangePassword: false }, null, context),
    ).toEqual({ mustChangePassword: false });
    expect(() => guard.handleRequest(null, null, null, context)).toThrow(
      UnauthorizedException,
    );
  });
});

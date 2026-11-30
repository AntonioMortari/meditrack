import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const authService = { login: jest.fn(), logout: jest.fn() } as any;
  const controller = new AuthController(authService);

  it('passes the client ip to login', async () => {
    await controller.login(
      { email: 'a@b.com', password: 'x' },
      { ip: '9.9.9.9' },
    );
    expect(authService.login).toHaveBeenCalledWith(
      { email: 'a@b.com', password: 'x' },
      '9.9.9.9',
    );
  });

  it('passes the token jti/exp to logout', async () => {
    await controller.logout({ user: { tokenJti: 'j', tokenExp: 5 } });
    expect(authService.logout).toHaveBeenCalledWith('j', 5);
  });
});

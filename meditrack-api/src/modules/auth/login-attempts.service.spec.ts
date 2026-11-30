import {
  LoginAttemptsService,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_SECONDS,
} from './login-attempts.service';

describe('LoginAttemptsService', () => {
  const lock = (s: LoginAttemptsService, now: number) => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++)
      s.registerFailure('ip', 'A@b.com', now);
  };

  it('locks after the maximum failures, case-insensitively on email', () => {
    const s = new LoginAttemptsService();
    lock(s, 1000);
    expect(s.retryAfter('ip', 'a@B.com', 1000)).toBe(LOGIN_WINDOW_SECONDS);
    expect(s.retryAfter('other-ip', 'a@b.com', 1000)).toBe(0);
  });

  it('unlocks when the window passes', () => {
    const s = new LoginAttemptsService();
    lock(s, 1000);
    expect(
      s.retryAfter('ip', 'a@b.com', 1000 + LOGIN_WINDOW_SECONDS * 1000 + 1),
    ).toBe(0);
  });

  it('reset clears the counter', () => {
    const s = new LoginAttemptsService();
    lock(s, 1000);
    s.reset('ip', 'a@b.com');
    expect(s.retryAfter('ip', 'a@b.com', 1000)).toBe(0);
  });
});

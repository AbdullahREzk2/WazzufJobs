import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ResetPassword } from './reset-password';

// The reset email links to this SPA route with the email and the Identity reset code.
describe('ResetPassword', () => {
  const STRONG = 'Str0ng#Pass';
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'reset-password', component: ResetPassword }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(url: string) {
    const harness = await RouterTestingHarness.create();
    return harness.navigateByUrl(url, ResetPassword);
  }

  it('reads the email and code from the link, restoring "+" turned into a space', async () => {
    const component = await open('/reset-password?email=candidate%40example.test&code=abc%20def');

    expect(component.linkValid).toBe(true);
    expect(component.email).toBe('candidate@example.test');
    expect(component.code).toBe('abc+def');
  });

  it('refuses to submit from an incomplete link without calling the API', async () => {
    const component = await open('/reset-password?email=candidate%40example.test');
    component.newPassword = STRONG;
    component.confirmPassword = STRONG;

    expect(component.linkValid).toBe(false);
    expect(component.canSubmit).toBe(false);
    component.reset();

    expect(component.error).toBe('This reset link is invalid or incomplete. Request a new one.');
    http.expectNone(r => r.url.endsWith('/auth/Reset-Password'));
  });

  it('cannot submit a weak or mismatched password', async () => {
    const component = await open('/reset-password?email=candidate%40example.test&code=abc');

    component.newPassword = 'weak';
    component.confirmPassword = 'weak';
    expect(component.canSubmit).toBe(false);

    component.newPassword = STRONG;
    component.confirmPassword = STRONG + 'x';
    expect(component.canSubmit).toBe(false);
  });

  it('posts the email, code and new password to the API', async () => {
    const component = await open('/reset-password?email=candidate%40example.test&code=abc%2Bdef');
    component.newPassword = STRONG;
    component.confirmPassword = STRONG;
    expect(component.canSubmit).toBe(true);

    component.reset();

    const req = http.expectOne(r => r.url.endsWith('/auth/Reset-Password'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'candidate@example.test', code: 'abc+def', newPassword: STRONG });
    req.flush({ detail: 'Invalid token.' }, { status: 400, statusText: 'Bad Request' });

    expect(component.success).toBe(false);
    expect(component.error).toBe('Invalid token.');
  });
});

import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ConfirmEmail } from './confirm-email';

// The confirmation email links to this SPA route; the component reads userId and code from the
// query string and calls the API.
describe('ConfirmEmail', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'confirm-email', component: ConfirmEmail }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(url: string) {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(url, ConfirmEmail);
    return { harness, component };
  }

  it('confirms the account with the userId and code from the link', async () => {
    const { harness, component } = await open('/confirm-email?userId=u-1&code=abc%2Bdef');

    const req = http.expectOne(r => r.url.endsWith('/auth/Confirm-Email'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('userId')).toBe('u-1');
    expect(req.request.params.get('code')).toBe('abc+def');
    req.flush(null);
    harness.detectChanges();

    expect(component.success).toBe(true);
    expect(component.loading).toBe(false);
    expect(component.error).toBe('');
  });

  it('restores a "+" in the code that a mail client turned into a space', async () => {
    await open('/confirm-email?userId=u-1&code=abc%20def');

    const req = http.expectOne(r => r.url.endsWith('/auth/Confirm-Email'));
    expect(req.request.params.get('code')).toBe('abc+def');
    req.flush(null);
  });

  it('rejects an incomplete link without calling the API', async () => {
    const { harness, component } = await open('/confirm-email?userId=u-1');

    http.expectNone(r => r.url.endsWith('/auth/Confirm-Email'));
    expect(component.loading).toBe(false);
    expect(component.success).toBe(false);
    expect(harness.routeNativeElement?.textContent).toContain('This confirmation link is invalid.');
  });

  it('shows the API error detail when confirmation fails', async () => {
    const { harness, component } = await open('/confirm-email?userId=u-1&code=expired');

    http.expectOne(r => r.url.endsWith('/auth/Confirm-Email'))
      .flush({ detail: 'Invalid or expired token.' }, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();

    expect(component.success).toBe(false);
    expect(harness.routeNativeElement?.textContent).toContain('Invalid or expired token.');
  });
});

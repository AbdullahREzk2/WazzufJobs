import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Register } from './register';

describe('Register', () => {
  const STRONG = 'Str0ng#Pass';
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function fill(password = STRONG, confirmPassword = password) {
    component.firstName = 'Test';
    component.lastName = 'Candidate';
    component.email = 'candidate@example.test';
    component.password = password;
    component.confirmPassword = confirmPassword;
  }

  it('renders the registration form', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('input[type="email"]')).not.toBeNull();
  });

  it('requires every field without calling the API', () => {
    component.register();

    expect(component.error).toBe('Please fill in all fields.');
    http.expectNone(r => r.url.endsWith('/auth/register'));
  });

  it('rejects a weak password without calling the API', () => {
    fill('weak');
    component.register();

    expect(component.error).not.toBe('');
    http.expectNone(r => r.url.endsWith('/auth/register'));
  });

  it('rejects mismatched passwords without calling the API', () => {
    fill(STRONG, STRONG + 'x');
    component.register();

    expect(component.error).not.toBe('');
    http.expectNone(r => r.url.endsWith('/auth/register'));
  });

  it('posts the registration and shows success', () => {
    fill();
    component.register();

    const req = http.expectOne(r => r.url.endsWith('/auth/register'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      firstName: 'Test',
      lastName: 'Candidate',
      email: 'candidate@example.test',
      password: STRONG,
      confirmPassword: STRONG
    });
    req.flush(null);

    expect(component.success).toBe(true);
    expect(component.loading).toBe(false);
  });

  it('shows the API error detail when registration fails', () => {
    fill();
    component.register();

    http.expectOne(r => r.url.endsWith('/auth/register'))
      .flush({ detail: 'Email is already registered.' }, { status: 409, statusText: 'Conflict' });

    expect(component.success).toBe(false);
    expect(component.error).toBe('Email is already registered.');
  });
});

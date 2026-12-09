import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { provideRouter, Router } from '@angular/router';

import { LandingComponent as Landing } from './landing.component';

// jsdom has no WebGL: like a browser with WebGL unavailable or disabled, every canvas context
// request returns null, so THREE.WebGLRenderer cannot be created. The landing page must still
// render, and leaving it must not throw.
describe('Landing (no WebGL available)', () => {
  let component: Landing;
  let fixture: ComponentFixture<Landing>;
  let getContext: ReturnType<typeof vi.spyOn>;
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    // three.js logs its own "Error creating WebGL context" before throwing.
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await TestBed.configureTestingModule({
      imports: [Landing],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(Landing);
    component = fixture.componentInstance;
    fixture.detectChanges(); // runs ngAfterViewInit, which tries to create the WebGL renderer
    await fixture.whenStable();
  });

  afterEach(() => {
    getContext.mockRestore();
    consoleError.mockRestore();
  });

  it('attempted to create the WebGL renderer and still renders the page content', () => {
    expect(getContext).toHaveBeenCalled();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    for (const stat of component.stats) {
      expect(text).toContain(stat.label);
    }
    for (const feature of component.features) {
      expect(text).toContain(feature.title);
    }
  });

  it('is destroyed without errors although the 3D scene was never created', () => {
    expect(() => fixture.destroy()).not.toThrow();
  });

  it('navigates from the calls to action', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.goToRegister();
    component.goToLogin();
    component.goToJobs();

    expect(navigate.mock.calls.map(call => call[0])).toEqual([['/register'], ['/login'], ['/jobs']]);
  });
});

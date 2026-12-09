import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppComponent } from './app.component';

// AppComponent is the root bootstrapped by src/main.ts. (The generated `App` scaffold in app.ts
// renders Angular's placeholder page and is not used by the application.)
describe('AppComponent (root)', () => {
  const NOTICE_KEY = 'wazzuf_demo_notice_dismissed';
  let fixture: ComponentFixture<AppComponent>;

  async function create(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('renders the router outlet', async () => {
    const el = await create();
    expect(el.querySelector('router-outlet')).not.toBeNull();
  });

  it('shows the demo notice warning against uploading real documents', async () => {
    const el = await create();
    const notice = el.querySelector('.demo-notice[role="note"]');
    expect(notice).not.toBeNull();
    expect(notice?.textContent).toContain('Please do not upload real CVs or personal documents.');
  });

  it('hides the notice when dismissed and remembers it for the browser session', async () => {
    const el = await create();
    (el.querySelector('.demo-notice button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(el.querySelector('.demo-notice')).toBeNull();
    expect(sessionStorage.getItem(NOTICE_KEY)).toBe('1');
  });

  it('does not show the notice again once dismissed in this session', async () => {
    sessionStorage.setItem(NOTICE_KEY, '1');
    const el = await create();
    expect(el.querySelector('.demo-notice')).toBeNull();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Dashboard } from './dashboard';
import { MyApplication } from '../../core/models/application.models';
import { ApplicationStatus } from '../../core/models/enums';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;
  let http: HttpTestingController;

  const applications: MyApplication[] = [
    { id: 1, jobTitle: 'Backend Engineer', jobLocation: 'Cairo', categoryName: 'Engineering', status: 'Pending', appliedAt: '2026-12-01T00:00:00Z' },
    { id: 2, jobTitle: 'QA Engineer', jobLocation: 'Giza', categoryName: 'Engineering', status: 'Rejected', appliedAt: '2026-12-02T00:00:00Z' },
    { id: 3, jobTitle: 'Data Analyst', jobLocation: 'Alexandria', categoryName: 'Data', status: 'Under Review', appliedAt: '2026-12-03T00:00:00Z' }
  ];

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges(); // ngOnInit
  });

  afterEach(() => http.verify());

  function flushLoad(isProfileComplete: boolean, items: MyApplication[]) {
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/onboarding/status'))
      .flush({ isProfileComplete });
    const req = http.expectOne(r => r.method === 'GET' && r.url.endsWith('/applications/my-applications'));
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('8');
    req.flush({ items, totalCount: items.length, page: 1, pageSize: 8, totalPages: 1, hasNextPage: false, hasPrevPage: false });
    fixture.detectChanges();
  }

  it('lists the candidate\'s applications with in-progress counts', () => {
    flushLoad(true, applications);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(component.loading).toBe(false);
    expect(text).toContain('Backend Engineer');
    expect(text).toContain('QA Engineer');
    expect(text).toContain('Data Analyst');
    expect(component.inProgressCount()).toBe(2);
    expect(text).not.toContain('Complete your profile');
  });

  it('filters applications by status', () => {
    flushLoad(true, applications);

    component.setStatusFilter(ApplicationStatus.UnderReview);
    expect(component.filteredApplications.map(a => a.id)).toEqual([3]);

    component.setStatusFilter(null);
    expect(component.filteredApplications.map(a => a.id)).toEqual([1, 2, 3]);
  });

  it('prompts to complete the profile when onboarding is incomplete', () => {
    flushLoad(false, []);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(component.needsOnboarding).toBe(true);
    expect(text).toContain('Complete your profile');
    expect(text).toContain('Ready to take the next step?');
  });

  it('stops loading when the applications request fails', () => {
    http.expectOne(r => r.url.endsWith('/onboarding/status')).flush({ isProfileComplete: true });
    http.expectOne(r => r.url.endsWith('/applications/my-applications'))
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(component.loading).toBe(false);
    expect(component.applications).toEqual([]);
  });
});

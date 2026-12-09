import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { JobDetail } from './job-detail';
import { Job } from '../../../core/models/job.models';

@Component({ template: 'jobs list' })
class JobListStub {}

describe('JobDetail', () => {
  let http: HttpTestingController;

  const job: Job = {
    id: 7,
    title: 'Backend Engineer',
    description: 'Build APIs.',
    location: 'Cairo',
    skills: ['C#', 'SQL'],
    jobType: 'FullTime',
    workplaceType: 'Remote',
    categoryName: 'Engineering',
    postedBy: 'WazzufJobs',
    salaryMin: 1000,
    salaryMax: 2000,
    status: 'Active',
    createdAt: '2026-12-01T00:00:00Z',
    expiresAt: null
  } as Job;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'jobs', component: JobListStub },
          { path: 'jobs/:id', component: JobDetail }
        ]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(id: string) {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(`/jobs/${id}`, JobDetail);
    return { harness, component };
  }

  /** Answers the three requests made on load: the job, the candidate's CV and saved jobs. */
  function flushLoad(opts: { hasCv: boolean; savedJobIds: number[] }) {
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/jobs/7')).flush(job);
    const cv = http.expectOne(r => r.method === 'GET' && r.url.endsWith('/cv'));
    if (opts.hasCv) cv.flush({});
    else cv.flush({ detail: 'No CV.' }, { status: 404, statusText: 'Not Found' });
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/SavedJobs'))
      .flush(opts.savedJobIds.map(jobId => ({ jobId })));
  }

  it('loads and renders the job from the route id', async () => {
    const { harness, component } = await open('7');
    flushLoad({ hasCv: true, savedJobIds: [7] });
    harness.detectChanges();

    expect(component.loading).toBe(false);
    expect(component.isSaved).toBe(true);
    const text = harness.routeNativeElement?.textContent ?? '';
    expect(text).toContain('Backend Engineer');
    expect(text).toContain('$1000 – $2000');
    expect(text).toContain('C#');
  });

  it('redirects to the job list for an invalid id without calling the API', async () => {
    const { harness } = await open('not-a-number');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/jobs');
    http.expectNone(() => true);
  });

  it('does not apply without a CV', async () => {
    const { component } = await open('7');
    flushLoad({ hasCv: false, savedJobIds: [] });

    component.apply();

    expect(component.error).toBe('Please upload your CV in Profile before applying.');
    http.expectNone(r => r.url.endsWith('/apply'));
  });

  it('applies to the job when the candidate has a CV', async () => {
    const { component } = await open('7');
    flushLoad({ hasCv: true, savedJobIds: [] });

    component.apply();
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/applications/job/7/apply'));
    req.flush(null);

    expect(component.applied).toBe(true);
    expect(component.success).toContain('Application submitted!');
  });
});

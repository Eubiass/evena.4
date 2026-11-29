import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SocialLogin } from './social-login';
import { API_URL } from '../../../../config/api.config';

describe('SocialLogin', () => {
  let fixture:ComponentFixture<SocialLogin>;
  let http:HttpTestingController;
  beforeEach(async()=>{
    await TestBed.configureTestingModule({imports:[SocialLogin],providers:[provideHttpClient(),provideHttpClientTesting()]}).compileComponents();
    fixture=TestBed.createComponent(SocialLogin);
    http=TestBed.inject(HttpTestingController);
  });
  it('keeps Apple disabled and Google unavailable when not configured',async()=>{
    fixture.detectChanges();
    http.expectOne(`${API_URL}/auth/google/config`).flush({habilitado:false});
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.apple').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Login com Google ainda não configurado.');
    http.verify();
  });
});

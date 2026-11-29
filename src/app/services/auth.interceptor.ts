import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { API_URL } from '../config/api.config';
export const authInterceptor:HttpInterceptorFn=(req,next)=>{
  if(!req.url.startsWith(API_URL+'/') || /\/(autenticar|cadastrar|renovar)$/.test(req.url) || req.url.startsWith(API_URL+'/auth/google/') || req.headers.has('Authorization'))return next(req);
  const auth=inject(AuthService);
  if(!auth.accessToken)return next(req);
  return auth.tokenValido().pipe(switchMap(token=>next(req.clone({setHeaders:{Authorization:`Bearer ${token}`}})).pipe(catchError(e=>{
    if(!(e instanceof HttpErrorResponse)||e.status!==401||req.url.endsWith('/perfis/me/alterar-senha'))return throwError(()=>e);
    const retry=auth.accessToken!==token?auth.tokenValido():auth.renovar().pipe(switchMap(()=>auth.tokenValido()));
    return retry.pipe(switchMap(t=>next(req.clone({setHeaders:{Authorization:`Bearer ${t}`}}))));
  }))));
};

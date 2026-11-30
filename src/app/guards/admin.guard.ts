import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { catchError, map, of } from 'rxjs';
export const adminGuard:CanActivateFn=()=>{const auth=inject(AuthService),router=inject(Router);if(!auth.accessToken)return router.createUrlTree(['/login'],{queryParams:{returnUrl:'/admin'}});return auth.atualizarSessao().pipe(map(p=>p.role==='ADMIN'||router.createUrlTree(['/'])),catchError(()=>of(router.createUrlTree(['/login']))));};
export const perfilGuard:CanActivateFn=(_route,state)=>inject(AuthService).accessToken?true:inject(Router).createUrlTree(['/login'],{queryParams:{returnUrl:state.url}});

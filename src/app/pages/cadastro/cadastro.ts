
import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { finalize } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { OrganizerForm } from '../../shared/components/cadastroLogin/organizer-form/organizer-form';
import { BrandSideAuth } from '../../shared/components/cadastroLogin/brand-side-auth/brand-side-auth';
import { ProfileToggle } from '../../shared/components/cadastroLogin/profile-toggle/profile-toggle';
import { SocialLogin } from '../../shared/components/cadastroLogin/social-login/social-login';
import { Header } from '../../shared/components/header/header';
import { Footer } from '../../shared/components/footer/footer';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-cadastro',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    BrandSideAuth,
    ProfileToggle,
    SocialLogin,
    OrganizerForm,
    Header,
    Footer
  ],
  templateUrl: './cadastro.html',
  styleUrl: './cadastro.css'
})
export class Cadastro {
  tipoPerfil: 'usuario' | 'organizador' = 'usuario';

  nome = '';
  emailUsuario = '';
  nomeUsuario = '';
  senhaUsuario = '';
  confirmarSenhaUsuario = '';

  cadastrandoUsuario = false;
  cadastrandoOrganizador = false;
  mensagemErro = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private cdr: ChangeDetectorRef,
    private zone: NgZone
  ) {
    if (this.route.snapshot.queryParamMap.get('perfil') === 'organizador') {
      this.tipoPerfil = 'organizador';
    }
  }

  mudarPerfil(perfil: string): void {
    this.tipoPerfil = perfil as 'usuario' | 'organizador';
    this.mensagemErro = '';
  }

  executarCadastroUsuario(event: Event): void {
    event.preventDefault();

    if (this.cadastrandoUsuario) {
      return;
    }

    if (this.senhaUsuario !== this.confirmarSenhaUsuario) {
      this.mensagemErro = 'As senhas não coincidem.';
      return;
    }

    this.mensagemErro = '';
    this.cadastrandoUsuario = true;

    this.authService.cadastrarUsuario({
      nome: this.nome,
      email: this.emailUsuario,
      senha: this.senhaUsuario,
      arroba: this.nomeUsuario.trim() ? '@'+this.nomeUsuario.trim().replace(/^@/, '') : undefined
    }).pipe(finalize(() => this.finalizarCadastro('usuario'))).subscribe({
      next: () => {
        this.cadastrandoUsuario = false;
        this.router.navigate(['/perfil-usuario']);
      },
      error: erro => {
        this.cadastrandoUsuario = false;
        this.mensagemErro =
          erro?.error?.mensagem
          || erro?.error?.message
          || erro?.error?.erro
          || 'Não foi possível concluir o cadastro. Confira os dados e tente novamente.';
      }
    });
  }

  executarCadastroOrganizador(dadosOrganizador: any): void {
    if (this.cadastrandoOrganizador) {
      return;
    }

    this.mensagemErro = '';
    this.cadastrandoOrganizador = true;

    this.authService.cadastrarOrganizador(dadosOrganizador).pipe(finalize(() => this.finalizarCadastro('organizador'))).subscribe({
      next: () => {
        this.cadastrandoOrganizador = false;
        this.router.navigate(['/perfil-organizador']);
      },
      error: erro => {
        this.cadastrandoOrganizador = false;
        this.mensagemErro =
          erro?.error?.mensagem
          || erro?.error?.message
          || erro?.error?.erro
          || 'Não foi possível concluir o cadastro. Tente novamente.';
        if (this.authService.perfilAtual && !this.authService.getSessao()) this.mensagemErro += ' Sua conta de usuário foi criada; acesse o perfil e use Cadastrar empresa para tentar novamente.';
      }
    });
  }

  private finalizarCadastro(tipo: 'usuario' | 'organizador'): void {
    this.zone.run(() => {
      if (tipo === 'usuario') this.cadastrandoUsuario = false;
      else this.cadastrandoOrganizador = false;
      this.cdr.markForCheck();
    });
  }

  get podeRecuperarEmpresa():boolean {return !!this.authService.perfilAtual && !this.authService.getSessao();}

  aposGoogle(): void {
    const destino = this.authService.isAdmin ? '/admin' : this.authService.getSessao() ? '/perfil-organizador' : '/perfil-usuario';
    this.router.navigateByUrl(destino);
  }
}

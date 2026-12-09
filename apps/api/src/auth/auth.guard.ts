import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "./auth.service.js";
import { extractRequestFromContext, IS_PUBLIC_KEY } from "./decorators.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(AuthService)
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = extractRequestFromContext(context);
    if (!request?.headers) {
      throw new UnauthorizedException("Authentification requise.");
    }

    const session = await this.authService.getSessionFromHeaders(request.headers);
    if (!session?.user) {
      throw new UnauthorizedException("Authentification requise.");
    }

    request.authSession = session;
    request.authUser = session.user;
    return true;
  }
}

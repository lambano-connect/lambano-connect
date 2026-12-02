import type { IncomingMessage } from "node:http";
import type { UserRole } from "@lambano/shared";
import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "lambano:isPublic";
export const ROLES_KEY = "lambano:roles";

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string | null;
  cgvAcceptedAt?: Date | string | null;
}

export interface AuthenticatedSession {
  session: {
    id: string;
    token: string;
    userId: string;
    expiresAt: Date | string;
  };
  user: AuthenticatedUser;
}

export interface AuthenticatedRequest extends IncomingMessage {
  authSession?: AuthenticatedSession;
  authUser?: AuthenticatedUser;
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedSession | undefined => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.authSession;
  },
);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.authUser;
  },
);

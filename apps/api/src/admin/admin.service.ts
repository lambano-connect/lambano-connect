import { type UserRole, UserRoleSchema } from "@lambano/shared";
import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { AuditLogService } from "../auth/audit-log.service.js";
import { AuthService, type StoredUserSummary } from "../auth/auth.service.js";

@Injectable()
export class AdminService {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService,
    @Inject(AuditLogService)
    private readonly auditLog: AuditLogService,
  ) {}

  async updateUserRole(
    actorUserId: string,
    targetUserId: string,
    rawRole: unknown,
  ): Promise<{ user: StoredUserSummary; previousRole: UserRole }> {
    const parsedRole = UserRoleSchema.safeParse(rawRole);
    if (!parsedRole.success) {
      throw new BadRequestException(
        "Rôle invalide. Rôles autorisés : client, operator_fr, operator_ga, admin.",
      );
    }

    const existing = await this.authService.findUserSummaryById(targetUserId);
    if (!existing) {
      throw new NotFoundException("Utilisateur introuvable.");
    }

    const previousRole = existing.role;
    const updated = await this.authService.updateUserRole(targetUserId, parsedRole.data);
    if (!updated) {
      throw new NotFoundException("Utilisateur introuvable.");
    }

    await this.auditLog.record({
      actorUserId,
      action: "user.role_updated",
      entityType: "user",
      entityId: targetUserId,
      before: { role: previousRole },
      after: { role: parsedRole.data },
    });

    return { user: updated, previousRole };
  }
}

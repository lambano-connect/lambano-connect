import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("retourne le statut ok et les constantes partagées depuis @lambano/shared", () => {
    const controller = new HealthController();
    const res = controller.check();
    expect(res.status).toBe("ok");
    expect(res.service).toBe("Lambano Connect");
    expect(res.eurToFcfaRate).toBe(655.957);
  });
});

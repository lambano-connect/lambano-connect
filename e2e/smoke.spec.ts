import { expect, test } from "@playwright/test";
import { BRAND_PROMISE, ORDER_STATUSES } from "../packages/shared/src/index";

test("les constantes partagées du domaine sont cohérentes", async () => {
  expect(BRAND_PROMISE).toBe("Tu trouves. Lambano s'occupe du reste.");
  expect(ORDER_STATUSES).toHaveLength(10);
});

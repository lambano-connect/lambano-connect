import "reflect-metadata";
import {
  AuditOrderAnomalyToolInputSchema,
  GetOrderTrackingToolInputSchema,
  LAMBANO_MCP_TOOL_NAMES,
  LAMBANO_MCP_TOOLS,
  ParseProductUrlToolInputSchema,
  ProvisionalQuoteCardSchema,
  SearchCatalogToolInputSchema,
  SimulateQuoteToolInputSchema,
  WeightAnomalyAlertCardSchema,
} from "@lambano/shared";
import { connectMcpClient } from "@nestjs/mcp/testing";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "../auth/audit-log.service.js";
import type { CreateAuthDependencies } from "../auth/auth.config.js";
import { AUTH_OPTIONS_TOKEN, AuthService } from "../auth/auth.service.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import { InMemoryOrdersRepository } from "../orders/orders.repository.js";
import { ORDERS_REPOSITORY_TOKEN } from "../orders/orders.types.js";
import { resolveMcpAllowedOrigins } from "./mcp.config.js";
import {
  McpAuditOrderAnomalyInputSchema,
  McpGetOrderTrackingInputSchema,
  McpParseProductUrlInputSchema,
  McpSearchCatalogInputSchema,
  McpSimulateQuoteInputSchema,
} from "./mcp-tool-schemas.js";

describe("Serveur @nestjs/mcp + RBAC + Parité schémas (#17)", () => {
  let app: NestNodeApplication;
  let ordersRepo: InMemoryOrdersRepository;
  let clientToken = "";
  let clientUserId = "";
  let operatorToken = "";

  beforeAll(async () => {
    const memoryDb: MemoryDB = { user: [], session: [], account: [], verification: [] };
    ordersRepo = new InMemoryOrdersRepository();

    const authOverrides: Partial<CreateAuthDependencies> = {
      databaseAdapter: memoryAdapter(memoryDb),
      secret: "test-secret-lambano-connect-32-chars-minimum",
      baseURL: "http://localhost:4000",
      trustedOrigins: ["http://localhost:3000"],
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DB_CONNECTION_TOKEN)
      .useValue(null)
      .overrideProvider(DB_TOKEN)
      .useValue(null)
      .overrideProvider(AUTH_OPTIONS_TOKEN)
      .useValue(authOverrides)
      .overrideProvider(AUDIT_LOG_WRITER_TOKEN)
      .useValue(new InMemoryAuditLogWriter())
      .overrideProvider(RATE_LIMIT_STORE_TOKEN)
      .useValue(new InMemoryRateLimitStore())
      .overrideProvider(ORDERS_REPOSITORY_TOKEN)
      .useValue(ordersRepo)
      .compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();

    const authService = moduleRef.get(AuthService);

    const signupClient = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({
        name: "Client MCP",
        email: "client-mcp@example.com",
        password: "Password123!",
        cgvAccepted: true,
      }),
    });
    expect(signupClient.statusCode).toBe(200);
    const clientData = JSON.parse(signupClient.payload) as {
      token: string;
      user: { id: string };
    };
    clientToken = clientData.token;
    clientUserId = clientData.user.id;

    const signupOperator = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({
        name: "Opérateur FR MCP",
        email: "op-mcp@example.com",
        password: "Password123!",
        cgvAccepted: true,
      }),
    });
    expect(signupOperator.statusCode).toBe(200);
    const operatorData = JSON.parse(signupOperator.payload) as {
      token: string;
      user: { id: string };
    };
    operatorToken = operatorData.token;
    await authService.updateUserRole(operatorData.user.id, "operator_fr");

    const now = new Date("2026-12-03T08:30:00.000Z");
    ordersRepo.seedOrder({
      id: "ord_mcp_1",
      orderNumber: "LAM-2026-0101",
      userId: clientUserId,
      serviceType: "SHOP",
      status: "ORDER_CONFIRMED",
      parallelStatus: null,
      estimatedWeightGrams: 600,
      actualWeightGrams: null,
      createdAt: now,
      updatedAt: now,
    });
    ordersRepo.seedOrder({
      id: "ord_mcp_other",
      orderNumber: "LAM-2026-0202",
      userId: "someone-else",
      serviceType: "SHOP",
      status: "IN_TRANSIT",
      parallelStatus: null,
      estimatedWeightGrams: 1200,
      actualWeightGrams: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("maintient la parité entre les schémas Zod v4 MCP et @lambano/shared", () => {
    const searchPayload = {
      query: "robe",
      marketplace: "SHEIN" as const,
      category: "STANDARD" as const,
      maxPriceFcfa: 25000,
      limit: 4,
    };
    expect(McpSearchCatalogInputSchema.parse(searchPayload)).toEqual(
      SearchCatalogToolInputSchema.parse(searchPayload),
    );

    const parsePayload = { url: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html" };
    expect(McpParseProductUrlInputSchema.parse(parsePayload)).toEqual(
      ParseProductUrlToolInputSchema.parse(parsePayload),
    );

    const quotePayload = {
      items: [
        {
          title: "Robe",
          unitPriceEurCents: 2499,
          quantity: 1,
          estimatedWeightGrams: 380,
          category: "STANDARD" as const,
        },
      ],
      originCountry: "FR" as const,
      destinationCity: "LIBREVILLE" as const,
      receptionMode: "RELAY_POINT" as const,
    };
    expect(McpSimulateQuoteInputSchema.parse(quotePayload)).toEqual(
      SimulateQuoteToolInputSchema.parse(quotePayload),
    );

    const trackingPayload = { orderNumber: "LAM-2026-0101" };
    expect(McpGetOrderTrackingInputSchema.parse(trackingPayload)).toEqual(
      GetOrderTrackingToolInputSchema.parse(trackingPayload),
    );

    const auditPayload = {
      orderNumber: "LAM-2026-0101",
      declaredWeightGrams: 1400,
      category: "STANDARD" as const,
    };
    expect(McpAuditOrderAnomalyInputSchema.parse(auditPayload)).toEqual(
      AuditOrderAnomalyToolInputSchema.parse(auditPayload),
    );
  });

  it("résout proprement les origines MCP sans schéma (host:port) et les adresses IPv6 entre crochets", () => {
    const origins = resolveMcpAllowedOrigins({
      CORS_ORIGIN: "localhost:3000, [::1]:3000, app.lambano.ga:3000",
      MCP_ALLOWED_ORIGINS: "https://admin.lambano.ga:8443/path",
    } as NodeJS.ProcessEnv);

    expect(origins).toEqual([
      "localhost",
      "127.0.0.1",
      "[::1]",
      "admin.lambano.ga",
      "app.lambano.ga",
    ]);
    expect(origins).not.toContain("[");
  });

  it("expose les 5 outils readOnlyHint=true et applique AuthGuard / RolesGuard", async () => {
    const unauthClient = await connectMcpClient(app);
    try {
      const listRes = await unauthClient.listTools();
      const toolNames = listRes.tools.map((t) => t.name).sort();
      expect(toolNames).toEqual([...LAMBANO_MCP_TOOL_NAMES].sort());
      for (const tool of listRes.tools) {
        expect(tool.annotations?.readOnlyHint).toBe(true);
      }

      const unauthCall = await unauthClient.callTool({
        name: LAMBANO_MCP_TOOLS.search_catalog.name,
        arguments: { query: "robe" },
      });
      expect(unauthCall.isError).toBe(true);
    } finally {
      await unauthClient.close();
    }

    const clientMcp = await connectMcpClient(app, {
      headers: { authorization: `Bearer ${clientToken}` },
    });
    try {
      const searchRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.search_catalog.name,
        arguments: { query: "robe", marketplace: "SHEIN", limit: 3 },
      });
      expect(searchRes.isError).not.toBe(true);
      const searchStructured = searchRes.structuredContent as {
        items: unknown[];
        totalCount: number;
      };
      expect(searchStructured.totalCount).toBeGreaterThan(0);

      const parseRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.parse_product_url.name,
        arguments: { url: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html" },
      });
      expect(parseRes.isError).not.toBe(true);

      const quoteRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.simulate_quote.name,
        arguments: {
          items: [
            {
              title: "Robe midi",
              unitPriceEurCents: 2499,
              quantity: 1,
              estimatedWeightGrams: 380,
              category: "STANDARD",
            },
          ],
          receptionMode: "RELAY_POINT",
        },
      });
      expect(quoteRes.isError).not.toBe(true);
      expect(
        ProvisionalQuoteCardSchema.parse(quoteRes.structuredContent).totalFcfa,
      ).toBeGreaterThan(0);

      const ownTrackRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.get_order_tracking.name,
        arguments: { orderNumber: "LAM-2026-0101" },
      });
      expect(ownTrackRes.isError).not.toBe(true);

      const otherTrackRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.get_order_tracking.name,
        arguments: { orderNumber: "LAM-2026-0202" },
      });
      expect(otherTrackRes.isError).toBe(true);

      const forbiddenAuditRes = await clientMcp.callTool({
        name: LAMBANO_MCP_TOOLS.audit_order_anomaly.name,
        arguments: {
          orderNumber: "LAM-2026-0101",
          declaredWeightGrams: 6000,
          category: "STANDARD",
        },
      });
      expect(forbiddenAuditRes.isError).toBe(true);
    } finally {
      await clientMcp.close();
    }

    const operatorMcp = await connectMcpClient(app, {
      headers: { authorization: `Bearer ${operatorToken}` },
    });
    try {
      const auditRes = await operatorMcp.callTool({
        name: LAMBANO_MCP_TOOLS.audit_order_anomaly.name,
        arguments: {
          orderNumber: "LAM-2026-0101",
          declaredWeightGrams: 6200,
          category: "STANDARD",
        },
      });
      expect(auditRes.isError).not.toBe(true);
      const alertCard = WeightAnomalyAlertCardSchema.parse(auditRes.structuredContent);
      expect(alertCard.recommendationFr).toContain("Anomalie");
    } finally {
      await operatorMcp.close();
    }
  });
});

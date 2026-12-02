import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "./schema.js";

const EXPECTED_TABLES = [
  "user",
  "session",
  "account",
  "verification",
  "user_address",
  "catalog_product",
  "cart",
  "cart_item",
  "tariff_route",
  "tariff_rule",
  "commission_tier",
  "tariff_history",
  "order",
  "order_item",
  "quote",
  "order_status_history",
  "payment",
  "shipment",
  "media_file",
  "dispute",
  "notification",
  "audit_log",
] as const;

describe("Drizzle PostgreSQL schema & migration (#5)", () => {
  const schemaTables = Object.values(schema).filter((value) => is(value, PgTable));
  const tableConfigs = schemaTables.map((table) => getTableConfig(table));

  it("définit exactement les 22 tables métier et auth avec clé primaire text id", () => {
    const names = tableConfigs.map((cfg) => cfg.name).sort();
    expect(names).toEqual([...EXPECTED_TABLES].sort());

    for (const cfg of tableConfigs) {
      const idCol = cfg.columns.find((col) => col.name === "id");
      expect(idCol, `Table ${cfg.name} sans colonne id`).toBeDefined();
      expect(idCol?.primary).toBe(true);
      expect(idCol?.columnType).toBe("PgText");
    }
  });

  it("stocke tous les montants monétaires en entiers (centimes EUR et FCFA entiers) sans flottants", () => {
    const moneyCols: Array<{ table: string; column: string; columnType: string }> = [];

    for (const cfg of tableConfigs) {
      for (const col of cfg.columns) {
        if (col.name.endsWith("_eur_cents") || col.name.endsWith("_fcfa")) {
          moneyCols.push({ table: cfg.name, column: col.name, columnType: col.columnType });
          expect(col.columnType, `${cfg.name}.${col.name} doit être PgInteger`).toBe("PgInteger");
        }
        expect(col.columnType).not.toBe("PgNumeric");
        expect(col.columnType).not.toBe("PgDoublePrecision");
        expect(col.columnType).not.toBe("PgReal");
      }
    }

    expect(moneyCols.length).toBeGreaterThanOrEqual(15);
  });

  it("utilise uniquement des horodatages UTC (withTimezone: true)", () => {
    const timestampCols: Array<{ table: string; column: string }> = [];

    for (const cfg of tableConfigs) {
      for (const col of cfg.columns) {
        if (col.columnType === "PgTimestamp") {
          timestampCols.push({ table: cfg.name, column: col.name });
          expect(
            (col as unknown as { withTimezone?: boolean }).withTimezone,
            `${cfg.name}.${col.name} doit activer withTimezone: true`,
          ).toBe(true);
        }
      }
    }

    expect(timestampCols.length).toBeGreaterThanOrEqual(30);
  });

  it("inclut les tables d'historisation (order_status_history, tariff_history, audit_log) et clés uniques métier", () => {
    const byName = new Map(tableConfigs.map((cfg) => [cfg.name, cfg]));

    expect(byName.get("order_status_history")?.foreignKeys.length).toBeGreaterThanOrEqual(2);
    expect(byName.get("tariff_history")?.foreignKeys.length).toBeGreaterThanOrEqual(2);
    expect(byName.get("audit_log")?.foreignKeys.length).toBeGreaterThanOrEqual(1);

    const orderNumCol = byName.get("order")?.columns.find((col) => col.name === "order_number");
    expect(orderNumCol?.isUnique).toBe(true);

    const routeCodeCol = byName.get("tariff_route")?.columns.find((col) => col.name === "code");
    expect(routeCodeCol?.isUnique).toBe(true);
  });

  it("contient une migration SQL générée et son journal Drizzle cohérents avec les 22 tables", () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const drizzleDir = path.resolve(currentDir, "../../drizzle");
    const journalPath = path.join(drizzleDir, "meta/_journal.json");

    expect(fs.existsSync(journalPath)).toBe(true);
    const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
      entries: Array<{ idx: number; tag: string }>;
    };
    expect(journal.entries.length).toBeGreaterThanOrEqual(1);

    const firstEntry = journal.entries[0];
    expect(firstEntry).toBeDefined();
    if (!firstEntry) return;

    const firstSqlPath = path.join(drizzleDir, `${firstEntry.tag}.sql`);
    expect(fs.existsSync(firstSqlPath)).toBe(true);

    const sql = fs.readFileSync(firstSqlPath, "utf8");
    for (const tableName of EXPECTED_TABLES) {
      expect(sql).toContain(`CREATE TABLE "${tableName}"`);
    }
    expect(sql).toContain("timestamp with time zone");
    expect(sql).not.toContain("timestamp without time zone");
  });
});

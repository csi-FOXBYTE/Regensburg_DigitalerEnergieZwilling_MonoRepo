import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Fastify from "fastify";
import { DEFAULT_CONFIG, validateConfig } from "@csi-foxbyte/regensburg_digitalerenergiezwilling_energycalculationcore";
import { ControllerRegistry, ServiceRegistry, createService, fastifyToab } from "../toab/index.js";
import configService from "./config.service.js";
import configController from "./config.controller.js";
import { AppError } from "../errors/app-error.js";
import { routeErrorHandler } from "../errors/route-error-handler.js";

type Row = {
  versionName: string;
  calculationConfig: string;
  subsidies: string[];
  isActive: boolean;
  createdAt: Date;
  publishedAt: Date | null;
};

// Only persistence and authentication are replaced. All config service and HTTP
// controller behavior runs unchanged, without opening a database connection.
async function setup() {
  const rows = new Map<string, Row>();
  let updates = 0;
  let roles = ["maintainer"];
  const config = {
    findUnique: async ({ where }: { where: { versionName: string } }) => rows.get(where.versionName) ?? null,
    findFirst: async () => [...rows.values()].find((row) => row.isActive) ?? null,
    findMany: async () => [...rows.values()],
    count: async () => [...rows.values()].filter((row) => row.isActive).length,
    create: async ({ data }: { data: Pick<Row, "versionName" | "calculationConfig" | "subsidies"> }) => {
      const row = { ...data, isActive: false, createdAt: new Date(), publishedAt: null };
      rows.set(row.versionName, row);
      return row;
    },
    update: async ({ where, data }: { where: { versionName: string }; data: Partial<Row> }) => {
      updates++;
      const row = { ...rows.get(where.versionName)!, ...data };
      rows.set(where.versionName, row);
      return row;
    },
    updateMany: async () => {
      for (const row of rows.values()) row.isActive = false;
    },
  };
  const database = { config, $transaction: async <T>(run: (tx: { config: typeof config }) => Promise<T>) => run({ config }) };
  const serviceRegistry = new ServiceRegistry();
  serviceRegistry.register(createService("database", async () => database));
  serviceRegistry.register(createService("auth", async () => ({
    verifyRequest: async () => ({
      sub: "synthetic-test-user",
      resource_access: { [process.env.AUTH_RESOURCE_ACCESS_CLIENT_ID ?? "digital-energy-twin"]: { roles } },
    }),
  })));
  serviceRegistry.register(configService);
  const controllerRegistry = new ControllerRegistry(serviceRegistry);
  controllerRegistry.register(configController);
  const app = Fastify();
  await app.register(fastifyToab, {
    getRegistries: async () => ({ serviceRegistry, controllerRegistry }),
    onRouteError: routeErrorHandler,
  });
  await app.ready();
  const service = await serviceRegistry.resolve().get<Awaited<ReturnType<typeof configService.factory>>>("config");
  return { app, rows, service, updates: () => updates, setRoles: (value: string[]) => { roles = value; } };
}

function legacyRow(versionName: string, isActive = false): Row {
  const config = structuredClone(DEFAULT_CONFIG);
  config.general.defaultPeoplePerApartment = 4.75;
  const { costs: _costs, ...legacy } = config;
  return { versionName, calculationConfig: JSON.stringify(legacy), subsidies: [], isActive,
    createdAt: new Date("2026-01-02"), publishedAt: null };
}

describe("renovation costs through config service and API", () => {
  it("creates valid virtual defaults on an empty database", async (t) => {
    const { app, service, rows } = await setup();
    t.after(() => app.close());
    for (const row of [await service.getConfig("DEFAULT"), await service.getActiveConfig()]) {
      const data = JSON.parse(row.calculationConfig);
      assert.deepEqual(data.costs, DEFAULT_CONFIG.costs);
      assert.equal(validateConfig(data).success, true);
    }
    assert.equal(rows.size, 0);
  });

  it("persists migration on named legacy load and preserves unrelated fields", async (t) => {
    const env = await setup();
    t.after(() => env.app.close());
    env.rows.set("legacy", legacyRow("legacy"));
    const row = await env.service.getConfig("legacy");
    const data = JSON.parse(row.calculationConfig);
    assert.deepEqual(data.costs, DEFAULT_CONFIG.costs);
    assert.equal(data.general.defaultPeoplePerApartment, 4.75);
    assert.equal(env.rows.get("legacy")!.calculationConfig, row.calculationConfig);
    assert.equal(env.updates(), 1);
    await env.service.getConfig("legacy");
    assert.equal(env.updates(), 1);
  });

  it("migrates active reads in memory and persists migration during activation", async (t) => {
    const env = await setup();
    t.after(() => env.app.close());
    const row = legacyRow("legacy", true);
    env.rows.set("legacy", row);
    const active = await env.service.getActiveConfig();
    assert.deepEqual(JSON.parse(active.calculationConfig).costs, DEFAULT_CONFIG.costs);
    assert.equal(env.updates(), 0);
    assert.equal("costs" in JSON.parse(env.rows.get("legacy")!.calculationConfig), false);
    const activated = await env.service.activateConfig("legacy");
    assert.equal(activated.isActive, true);
    assert.deepEqual(JSON.parse(activated.calculationConfig).costs, DEFAULT_CONFIG.costs);
    assert.equal(JSON.parse(activated.calculationConfig).general.defaultPeoplePerApartment, 4.75);
    assert.equal(env.updates(), 1);
  });

  it("rejects malformed or partial costs on save, load and activation without writes", async (t) => {
    const env = await setup();
    t.after(() => env.app.close());
    for (const costs of [undefined, null, {}, { ...DEFAULT_CONFIG.costs, outerWall: 0 }]) {
      const payload = JSON.stringify({ ...DEFAULT_CONFIG, costs });
      await assert.rejects(env.service.createConfig("invalid", payload, []), (error) =>
        error instanceof AppError && error.code === 400 && /costs/.test(error.message));
    }
    assert.equal(env.rows.size, 0);
    const row = legacyRow("invalid");
    row.calculationConfig = JSON.stringify({ ...DEFAULT_CONFIG, costs: {} });
    env.rows.set(row.versionName, row);
    await assert.rejects(env.service.getConfig("invalid"), (error) => error instanceof AppError && error.code === 500);
    await assert.rejects(env.service.activateConfig("invalid"), (error) => error instanceof AppError && error.code === 400);
    assert.equal(env.updates(), 0);
    assert.equal(row.isActive, false);
  });

  it("round-trips saved costs through named and public API reads with explicit activation", async (t) => {
    const env = await setup();
    t.after(() => env.app.close());
    const config = structuredClone(DEFAULT_CONFIG);
    config.costs.outerWall = 0.125;
    config.costs.entranceDoor = 321.75;
    config.costs.baseConstructionPriceIndex = 19.25;
    config.costs.currentConstructionPriceIndex = 0.5;
    config.costs.source = "Synthetische Quelle";
    config.costs.date = "2026-02-03";
    const saved = await env.app.inject({ method: "POST", url: "/api/admin/config", payload: {
      versionName: "synthetic-costs", calculationConfig: JSON.stringify(config), subsidies: [],
    } });
    assert.equal(saved.statusCode, 200, saved.body);
    assert.equal(saved.json().isActive, false);
    assert.equal((await env.service.getActiveConfig()).versionName, "DEFAULT");
    const named = await env.app.inject({ method: "GET", url: "/api/admin/config/synthetic-costs" });
    assert.equal(named.statusCode, 200, named.body);
    assert.deepEqual(JSON.parse(named.json().calculationConfig), config);
    const activated = await env.app.inject({ method: "PATCH", url: "/api/admin/config/synthetic-costs/activate" });
    assert.equal(activated.statusCode, 200, activated.body);
    const active = await env.app.inject({ method: "GET", url: "/api/public/config/active" });
    assert.equal(active.statusCode, 200, active.body);
    assert.deepEqual(JSON.parse(active.json().calculationConfig), config);
    assert.equal(env.updates(), 1);
  });

  it("keeps config editing restricted to existing permissions", async (t) => {
    const env = await setup();
    t.after(() => env.app.close());
    env.setRoles(["manager"]);
    const response = await env.app.inject({ method: "POST", url: "/api/admin/config", payload: {
      versionName: "forbidden", calculationConfig: JSON.stringify(DEFAULT_CONFIG), subsidies: [],
    } });
    assert.equal(response.statusCode, 403, response.body);
    assert.equal(env.rows.size, 0);
  });
});

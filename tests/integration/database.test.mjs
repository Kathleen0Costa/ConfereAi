import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schemaDb } from "../../scripts/schema-db.mjs";

const admin = "00000000-0000-4000-8000-000000000001";
const admin2 = "00000000-0000-4000-8000-000000000002";
const outsider = "00000000-0000-4000-8000-000000000003";
const inactive = "00000000-0000-4000-8000-000000000004";
const otherUnit = "00000000-0000-4000-8000-000000000005";
let db, unit, complex, room, employee, snapshot, session;
const q = (sql, params = []) => db.query(sql, params);
const first = async (sql, params = []) => (await q(sql, params)).rows[0];
const switchTo = async (id) => {
  await db.exec("reset role; set role authenticated");
  await q("select set_config('request.jwt.claim.sub',$1,false)", [id]);
};
const official = {
  asset_number: "000123",
  previous_asset_number: "003",
  description: "Mesa",
  responsible_unit_code: "2301701",
  original_conservation_state: "OFICIAL",
  acquisition_value: "4321.12",
  source_order: 1,
};
const importFile = (hash, rows, session = null) =>
  first(
    "select * from public.import_siad($1,'siad.csv',$2,$3::jsonb,'[]'::jsonb,$4)",
    [unit, hash.repeat(64), JSON.stringify(rows), session],
  );
const check = (
  version = 0,
  found = true,
  placement = "RECOLLECTION",
  chosenRoom = room,
  person = employee,
) =>
  first(
    "select public.save_inventory_check($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as version",
    [
      snapshot,
      version,
      found,
      found ? "GOOD" : null,
      found ? placement : null,
      found ? "BARCODE" : null,
      complex,
      chosenRoom,
      person,
      "Campo",
    ],
  );

beforeAll(async () => {
  db = await schemaDb();
  unit = (
    await first(
      "select id from public.organizational_units where responsible_unit_code='2301701'",
    )
  ).id;
  complex = (await first("select id from public.complexes where is_default"))
    .id;
  room = (await first("select id from public.rooms where name='NAF'")).id;
  employee = (
    await first(
      "insert into public.employees(organizational_unit_id,full_name,department_label,room_id) values($1,'Pessoa de teste','NAF',$2) returning id",
      [unit, room],
    )
  ).id;
  await q(
    "insert into public.organizational_units(id,name,acronym,responsible_unit_code) values($1,'Teste','UT','100')",
    [otherUnit],
  );
  for (const id of [admin, admin2, outsider, inactive]) {
    await q("insert into auth.users(id) values($1)", [id]);
    await q(
      "insert into public.profiles(id,full_name,email,active) values($1::uuid,'Conta de teste',$1::uuid::text||'@example.test',$2)",
      [id, id !== inactive],
    );
    await q(
      "insert into public.unit_memberships(user_id,organizational_unit_id) values($1,$2)",
      [id, id === outsider ? otherUnit : unit],
    );
  }
});
afterAll(async () => {
  await db?.close();
});

describe("PostgreSQL com migrations e RLS", () => {
  it("semeia três complexos e 11 salas e mantém um complexo padrão", async () => {
    expect(
      (await first("select count(*)::int n from public.complexes")).n,
    ).toBe(3);
    expect((await first("select count(*)::int n from public.rooms")).n).toBe(
      11,
    );
    await expect(
      q(
        "insert into public.complexes(organizational_unit_id,name,is_default) values($1,'Outro',true)",
        [unit],
      ),
    ).rejects.toMatchObject({ code: "23505" });
  });
  it("nega acesso anônimo e impede execuções de RPC administrativas", async () => {
    await db.exec("set role anon");
    await expect(q("select * from public.assets")).rejects.toMatchObject({
      code: "42501",
    });
    await expect(
      q("select public.asset_totals($1)", [unit]),
    ).rejects.toMatchObject({ code: "42501" });
  });
  it("isola unidades e bloqueia perfil inativo", async () => {
    await switchTo(outsider);
    expect((await q("select * from public.complexes")).rows).toHaveLength(0);
    await expect(importFile("a", [official])).rejects.toMatchObject({
      code: "42501",
    });
    await switchTo(inactive);
    expect(
      (await q("select * from public.unit_memberships")).rows,
    ).toHaveLength(0);
  });
  it("limita operações por usuário e janela", async () => {
    await switchTo(admin);
    for (let i = 0; i < 9; i++) {
      const allowed = await first(
        "select public.consume_operation_limit($1,'import') as allowed",
        [unit],
      );
      expect(allowed.allowed).toBe(i < 8);
    }
    await switchTo(admin2);
    expect(
      (
        await first(
          "select public.consume_operation_limit($1,'import') as allowed",
          [unit],
        )
      ).allowed,
    ).toBe(true);
  });
  it("importa de forma idempotente e preserva valores e localização desconhecida", async () => {
    await switchTo(admin);
    const batch = await importFile("a", [official]);
    expect(batch.inserted_rows).toBe(1);
    expect((await importFile("a", [official])).id).toBe(batch.id);
    const asset = await first(
      "select * from public.assets where asset_number='000123'",
    );
    expect(asset).toMatchObject({
      previous_asset_number: "003",
      complex_id: null,
      acquisition_value: "4321.12",
    });
  });
  it("inicia uma sessão com snapshot independente e aceita somente uma sessão ativa", async () => {
    session = (
      await first(
        "select public.create_inventory($1,'Inventário',2026,null,now(),now()+interval '1 day') as id",
        [unit],
      )
    ).id;
    await q("select public.transition_inventory($1,'active')", [session]);
    snapshot = (
      await first(
        "select id from public.inventory_session_assets where inventory_session_id=$1",
        [session],
      )
    ).id;
    const other = (
      await first(
        "select public.create_inventory($1,'Outro',2026,null,now(),now()+interval '1 day') as id",
        [unit],
      )
    ).id;
    await expect(
      q("select public.transition_inventory($1,'active')", [other]),
    ).rejects.toMatchObject({ code: "23505" });
    await importFile("b", [{ ...official, description: "Mesa corrigida" }]);
    expect(
      (
        await first(
          "select description_snapshot from public.inventory_session_assets where id=$1",
          [snapshot],
        )
      ).description_snapshot,
    ).toBe("Mesa");
  });
  it("compara todas as linhas oficiais sem mutação na prévia", async () => {
    await switchTo(admin);
    const { preview } = await first(
      "select public.preview_siad($1,$2::jsonb) as preview",
      [
        unit,
        JSON.stringify([
          { ...official, description: "Divergência de teste" },
          { ...official, asset_number: "00420" },
        ]),
      ],
    );
    expect(preview).toMatchObject({ inserted: 1, updated: 1, skipped: 0 });
    expect(preview.rows[0]).toMatchObject({
      asset_number: "000123",
      changed: ["Descrição"],
    });
    expect(
      (
        await first(
          "select description from public.assets where asset_number='000123'",
        )
      ).description,
    ).toBe("Mesa corrigida");
  });
  it("recusa ambiente incompatível, terceiro sem acesso e grava revisão com reavaliação", async () => {
    const wrongRoom = (
      await first("select id from public.rooms where name='Guarita'")
    ).id;
    await expect(
      check(0, true, "RECOLLECTION", wrongRoom, null),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      check(0, true, "RECOLLECTION", null, employee),
    ).rejects.toThrow();
    await switchTo(outsider);
    await expect(check()).rejects.toThrow("Bem indisponível");
    await switchTo(admin);
    expect((await check()).version).toBe(1);
    expect(
      (await first("select requires_reassessment from public.inventory_checks"))
        .requires_reassessment,
    ).toBe(true);
    expect(
      (await first("select original_conservation_state from public.assets"))
        .original_conservation_state,
    ).toBe("OFICIAL");
  });
  it("detecta versão obsoleta entre administradores e salva sem dados de conservação quando não localizado", async () => {
    await switchTo(admin2);
    await expect(check(0)).rejects.toMatchObject({ code: "40001" });
    expect((await check(1, true, "IN_USE")).version).toBe(2);
    expect(
      (await first("select requires_reassessment from public.inventory_checks"))
        .requires_reassessment,
    ).toBe(false);
    expect((await check(2, false)).version).toBe(3);
    expect(
      await first(
        "select located,conservation_state,requires_reassessment from public.inventory_checks",
      ),
    ).toEqual({
      located: false,
      conservation_state: null,
      requires_reassessment: null,
    });
    expect(
      (
        await first(
          "select count(*)::int n from public.asset_history where event_type='Conferência'",
        )
      ).n,
    ).toBe(3);
    expect(
      (
        await first(
          "select count(*)::int n from public.audit_logs where entity_type='inventory_checks'",
        )
      ).n,
    ).toBe(3);
  });
  it("preserva bens sem identificação e impede duplicação de identificados", async () => {
    const insert = (hasId, id) =>
      q(
        `insert into public.unlisted_assets(organizational_unit_id,inventory_session_id,found_location,has_identification,asset_number,
      description,conservation_state,complex_id) values($1,$2,'Local',$3,$4,'Cadeira','GOOD',$5)`,
        [unit, session, hasId, id, complex],
      );
    await insert(false, null);
    await insert(false, null);
    await insert(true, "00999");
    await expect(insert(true, "00999")).rejects.toMatchObject({
      code: "23505",
    });
    await expect(insert(false, "001")).rejects.toMatchObject({ code: "23514" });
    await expect(insert(true, null)).rejects.toMatchObject({ code: "23514" });
    await expect(insert(true, "000123")).rejects.toThrow("já integra");
    await importFile("c", [{ ...official, asset_number: "00999" }]);
    await q(
      "select public.review_unlisted($1,(select id from public.unlisted_assets where asset_number='00999'),'reconciled',(select id from public.assets where asset_number='00999'))",
      [unit],
    );
    expect(
      (await first("select count(*)::int n from public.unlisted_assets")).n,
    ).toBe(3);
  });
  it("bloqueia conferência finalizada e reabre somente mediante justificativa", async () => {
    await q("select public.transition_inventory($1,'completed')", [session]);
    await expect(check(3)).rejects.toThrow("não está ativa");
    await expect(
      q("select public.transition_inventory($1,'active')", [session]),
    ).rejects.toThrow("justificativa");
    await q(
      "select public.transition_inventory($1,'active','Revisão documental')",
      [session],
    );
    const counts = (
      await first("select public.inventory_totals($1) as totals", [session])
    ).totals;
    expect(counts).toMatchObject({
      total: 1,
      checked: 1,
      missing: 1,
      unlisted: 3,
      unidentified: 2,
    });
    await expect(q("delete from public.audit_logs")).rejects.toMatchObject({
      code: "42501",
    });
  });
  it("calcula totais filtrados no banco e exporta uma leitura consistente do snapshot", async () => {
    const execute = (filters) =>
      first(
        "select public.search_assets($1,$2::jsonb,array[]::uuid[],0,25,true) result",
        [unit, JSON.stringify(filters)],
      );
    const { result } = await execute({ q: "003", scan: "1", year: 2026 });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      asset_number: "000123",
      last_located: false,
      description: "Mesa corrigida",
    });
    expect(result.totals).toMatchObject({
      count: 1,
      missing: 1,
      value: 4321.12,
    });
    expect((await execute({ since: "2070-01-01" })).result.rows).toHaveLength(
      0,
    );
    const exportData = await first(
      "select public.official_export_rows($1,$2) as records",
      [unit, session],
    );
    expect(exportData.records.snapshot[0].description_snapshot).toBe("Mesa");
    const pending = await first(
      "select public.pending_assets($1,$2,0) as result",
      [unit, session],
    );
    expect(pending.result).toEqual({ count: 0, rows: [] });
    await switchTo(outsider);
    await expect(execute({})).rejects.toMatchObject({ code: "42501" });
  });
});

import { describe, expect, it } from "vitest";
import { bucketFor, computeDashboard, type CaseRow } from "@/features/dashboard/stats";

const base = (o: Partial<CaseRow> & Pick<CaseRow, "id">): CaseRow => ({
  procedureCode: "TKR", procedureName: "Total knee replacement", advisedOn: "2026-05-01", surgeryOn: "2026-06-01",
  complications: [], implants: [{ brand: "Orthova", model: "Genu PS", component: "Femoral" }], followUps: [], outcomes: [], ...o,
});

describe("surgeon dashboard maths", () => {
  it("buckets scores by days after surgery", () => {
    expect([-3, 0, 1, 42, 75, 76, 135, 136, 270, 271, 400].map(bucketFor)).toEqual([
      "Pre-op", "Pre-op", "6 wk", "6 wk", "6 wk", "3 mo", "3 mo", "6 mo", "6 mo", "1 yr", "1 yr",
    ]);
  });

  it("counts operations, complication rate, attendance and response rate within the period", () => {
    const cases = [
      base({ id: "a", complications: [{ id: "c1", type: "SSI_SUPERFICIAL", severity: "minor", on: "2026-06-20", by: "x", at: "" }],
        followUps: [{ dueOn: "2026-06-15", status: "DONE" }, { dueOn: "2026-07-15", status: "MISSED" }, { dueOn: "2027-06-01", status: "DUE" }] }),
      base({ id: "b", procedureCode: "THR", procedureName: "Total hip replacement", surgeryOn: "2026-08-10", advisedOn: "2026-07-01",
        complications: [{ id: "c2", type: "DISLOCATION", severity: "major", on: "2026-08-30", by: "x", at: "" }] }),
      base({ id: "c" }),
      base({ id: "old", surgeryOn: "2024-01-01" }), // outside 12 months
      base({ id: "planned", surgeryOn: null }),
    ];
    const reqs = [
      { createdOn: "2026-07-01", completed: true, channel: "WHATSAPP" },
      { createdOn: "2026-07-02", completed: false, channel: "WHATSAPP" },
      { createdOn: "2026-07-03", completed: true, channel: "IN_CLINIC" },
    ];
    const d = computeDashboard(cases, reqs, { today: "2026-11-17", from: "2025-11-17" });
    expect(d.kpis.operations).toBe(3);
    expect(d.kpis.complicationRate).toBeCloseTo(2 / 3);
    expect(d.kpis.majorCases).toBe(1);
    expect(d.kpis.followUpAttendance).toBeCloseTo(0.5); // future follow-up not counted
    expect(d.kpis.responseRate).toBeCloseTo(0.5); // in-clinic hand-overs don't count as "sent"
    expect(d.kpis.medianWaitDays).toBe(31);
    expect(d.byProcedure.map((p) => [p.code, p.n, p.complications])).toEqual([["TKR", 2, 1], ["THR", 1, 1]]);
    // Equal counts keep the order they were found in.
    expect(d.complicationsByType.map((t) => [t.type, t.n, t.major])).toEqual([["SSI_SUPERFICIAL", 1, 0], ["DISLOCATION", 1, 1]]);
    expect(d.recentComplications[0].type).toBe("DISLOCATION");
  });

  it("always shows 12 months ending this month", () => {
    const d = computeDashboard([base({ id: "a", surgeryOn: "2026-11-02" }), base({ id: "b", surgeryOn: "2025-12-31" })], [], { today: "2026-11-17", from: null });
    expect(d.monthly).toHaveLength(12);
    expect(d.monthly[0]).toEqual({ month: "2025-12", n: 1 });
    expect(d.monthly[11]).toEqual({ month: "2026-11", n: 1 });
  });

  it("groups outcomes by the main implant and averages per follow-up window", () => {
    const d = computeDashboard(
      [
        base({ id: "a", outcomes: [{ instrument: "OKS", score: 20, recordedOn: "2026-05-20" }, { instrument: "OKS", score: 36, recordedOn: "2026-07-10" }] }),
        base({ id: "b", outcomes: [{ instrument: "OKS", score: 40, recordedOn: "2026-07-14" }] }),
        base({ id: "c", implants: [{ brand: "Zimmer", model: "NexGen", component: null }] }),
        base({ id: "d", implants: [] }),
      ],
      [],
      { today: "2026-11-17", from: null },
    );
    expect(d.implants.map((i) => [i.key, i.cases])).toEqual([["Orthova Genu PS", 2], ["Zimmer NexGen", 1]]);
    const oks = d.implants[0].outcomes[0];
    expect(oks.higherIsBetter).toBe(true);
    expect(oks.points.find((p) => p.bucket === "Pre-op")).toMatchObject({ mean: 20, n: 1 });
    expect(oks.points.find((p) => p.bucket === "6 wk")).toMatchObject({ mean: 38, n: 2 });
    expect(oks.points.find((p) => p.bucket === "1 yr")).toMatchObject({ mean: null, n: 0 });
  });

  it("files a case under its main component, not the insert, liner, head or screws", () => {
    const hip = base({ id: "h", implants: [
      { brand: "Axiom", model: "Ceramic Head", component: "Femoral head" },
      { brand: "Axiom", model: "XLPE Liner", component: "Liner" },
      { brand: "Axiom", model: "TriLock Cup", component: "Acetabular cup" },
    ] });
    const knee = base({ id: "k", implants: [
      { brand: "Orthova", model: "Genu PS Insert", component: "Tibial insert" },
      { brand: "Orthova", model: "Genu PS Femoral", component: "Femoral component" },
    ] });
    const d = computeDashboard([hip, knee], [], { today: "2026-11-17", from: null });
    expect(d.implants.map((i) => i.key).sort()).toEqual(["Axiom TriLock Cup", "Orthova Genu PS Femoral"]);
  });
});

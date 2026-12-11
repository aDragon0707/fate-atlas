const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const systems = JSON.parse(fs.readFileSync(path.join(ROOT, "data/systems.json"), "utf8"));
const works = JSON.parse(fs.readFileSync(path.join(ROOT, "data/works.json"), "utf8"));
const characters = JSON.parse(fs.readFileSync(path.join(ROOT, "data/characters.json"), "utf8"));

const charIds = new Set(characters.map((c) => c.id));
const workMap = new Map(works.map((w) => [w.slug, w]));

test("systems.json provides objective non-ranking disclaimer and complete 5-step cultivation path", () => {
  assert.ok(systems.meta && typeof systems.meta.disclaimer === "string", "meta.disclaimer exists");
  assert.match(systems.meta.disclaimer, /相性/, "disclaimer stresses compatibility over raw stats");
  assert.match(systems.meta.disclaimer, /绝非绝对胜负排行/, "disclaimer rejects absolute fanboy ranking");

  assert.equal(systems.cultivationPath.length, 5, "5 structured magic cultivation stages");
  for (const step of systems.cultivationPath) {
    assert.ok(step.step && step.title && step.summary);
    assert.ok(Array.isArray(step.examples) && step.examples.length >= 2);
    for (const cid of step.examples) {
      assert.ok(charIds.has(cid), `cultivationPath char '${cid}' exists`);
    }
  }
});

test("Clock Tower 7 ranks cover Grand through Frame and disambiguate Grand Mage vs Grand Servant", () => {
  assert.equal(systems.clockTowerRanks.length, 6, "6 rows covering all 7 Clock Tower ranks");
  const allRankText = systems.clockTowerRanks.map((r) => `${r.rank} ${r.desc}`).join(" ");
  for (const keyword of ["冠位", "色位", "典位", "祭位", "开位", "长子", "末子"]) {
    assert.ok(allRankText.includes(keyword), `Clock Tower ranks include '${keyword}'`);
  }
  const grandEntry = systems.clockTowerRanks[0];
  assert.match(grandEntry.desc, /冠位从者|Grand Class/, "explicitly disambiguates Clock Tower Grand vs Grand Servant");

  for (const r of systems.clockTowerRanks) {
    for (const cid of r.chars) {
      assert.ok(charIds.has(cid), `clockTowerRanks char '${cid}' exists`);
    }
  }
});

test("Servant metrics bust the EX myth and include Noble Phantasm & Dead Apostle ladders", () => {
  const { stats, noblePhantasms, deadApostleLadder } = systems.servantMetrics;
  assert.ok(stats.length >= 3, "includes E~A, +, and EX stat specs");
  const exRow = stats.find((s) => s.grade.includes("EX"));
  assert.ok(exRow, "EX grade explanation present");
  assert.match(exRow.meaning, /绝不等于.*无敌|超出常规|无法量化/, "EX explicitly explained as unmeasurable, not strongest");

  assert.ok(noblePhantasms.length >= 5, "covers anti-unit through anti-world and Grand container");
  assert.ok(deadApostleLadder.length >= 3, "covers True Ancestor, 27 DAA, and standard Dead Apostles");
});

test("Power specification tiers (Spec S–E) and 4 upset cases have zero broken char/work/anchor links", () => {
  assert.equal(systems.powerTiers.length, 6, "Spec S through Spec E");
  assert.deepEqual(
    systems.powerTiers.map((t) => t.code),
    ["Spec S", "Spec A", "Spec B", "Spec C", "Spec D", "Spec E"]
  );
  for (const tier of systems.powerTiers) {
    assert.ok(tier.chars.length >= 2, `${tier.code} lists example entities`);
    for (const cid of tier.chars) {
      assert.ok(charIds.has(cid), `powerTiers ${tier.code} char '${cid}' exists`);
    }
  }

  assert.equal(systems.upsetCases.length, 4, "4 iconic compatibility upset cases");
  for (const uc of systems.upsetCases) {
    for (const cid of [...uc.left, ...uc.right]) {
      assert.ok(charIds.has(cid), `upsetCases char '${cid}' exists`);
    }
    const [ws, sec] = uc.anchor.split("#");
    const work = workMap.get(ws);
    assert.ok(work, `upsetCases anchor work '${ws}' exists`);
    const md = fs.readFileSync(path.join(ROOT, "content/works", work.file), "utf8");
    assert.ok(md.includes(`{#${sec}}`), `upsetCases anchor '${uc.anchor}' exists in ${work.file}`);
  }
});

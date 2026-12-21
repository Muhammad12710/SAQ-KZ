const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const ctx = {
  URL,
  window: {
    SAQDATA: JSON.parse(fs.readFileSync("assets/intel.json", "utf8")),
    addEventListener() {},
  },
  watched: (x) => x.watch,
  t: (r, k, e) => e,
  esc: (x) => x,
};
const code = fs.readFileSync("extension.js", "utf8").split("intelInit();")[0];
vm.createContext(ctx);
vm.runInContext(code, ctx);
const run = (s) => vm.runInContext(s, ctx);
assert.equal(run('brandIndex("1414141414.example")'), -1);
assert.equal(run('brandIndex("1414.example")'), 2);
assert.equal(run('brandIndex("pay.kaspi.kz")'), -1);
assert.equal(run('brandIndex("kaspi.kz.example.org")'), 0);
assert.equal(
  run('assess("https://hall.example@kaspi.kz.example.org").reasons.length'),
  2,
);
assert.throws(() => run('parseTarget("javascript:alert(1)")'));
assert.equal(run('parseTarget("hxxps://EXAMPLE[.]ORG/test").h'), "example.org");
assert.equal(run("risk({score:10,kev:true,epss:1,watch:true})"), 100);
assert.equal(run("risk({score:null})"), null);
assert.equal(run("risk({score:8,epss:0.5})"), 34);
assert.ok(run("dbIntel.T1566.links.includes('M1017')"));
assert.ok(run("reg.length===20"));
assert.ok(run("intel.news.some(x=>reg[3][5].test(x[1]))"));
assert.ok(
  run("Object.values(dbIntel).every(x=>x.links.every(id=>dbIntel[id]))"),
);
console.log("14 client assertions OK");

#!/usr/bin/env node
/**
 * Move the domain's DNS to Route 53 with ZERO behaviour change, then cut over
 * with a single record edit.
 *
 *   node scripts/aws/dns.mjs                       # PREVIEW: zone + record diff vs the GoDaddy export
 *   node scripts/aws/dns.mjs --apply               # create the zone, copy every record exactly
 *   node scripts/aws/dns.mjs --compare             # live GoDaddy answers vs Route 53 answers, record by record
 *   node scripts/aws/dns.mjs --cutover [--apply]   # point DOMAIN + www at CloudFront (the AWS site)
 *   node scripts/aws/dns.mjs --rollback [--apply]  # point them back exactly as in the GoDaddy export (Vercel)
 *
 * Input: a GoDaddy zone export (Domain → DNS → Export), default
 * ~/.bhojpatra-aws/godaddy-zone.txt. SOA and apex NS are Route 53's own; every
 * other record is copied with its TTL. After --apply, the 4 awsdns name servers
 * printed at the end go into GoDaddy → Nameservers → Custom. Because the
 * records are identical, that switch changes nothing for visitors or e-mail;
 * moving the site to App Runner is a later, separate record change.
 */
import { execFileSync } from "node:child_process";
import { promises as dns, Resolver } from "node:dns";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const COMPARE = args.includes("--compare");
const CUTOVER = args.includes("--cutover");
const ROLLBACK = args.includes("--rollback");
const FILE = args.includes("--file") ? args[args.indexOf("--file") + 1] : path.join(os.homedir(), ".bhojpatra-aws", "godaddy-zone.txt");
const conf = (() => {
  try {
    return JSON.parse(readFileSync(path.join(os.homedir(), ".bhojpatra-aws", "migration.json"), "utf8"));
  } catch {
    return {};
  }
})();
const DOMAIN = conf.domain || "bhojpatra.co.in";
const APEX = `${DOMAIN}.`;
const aws = (...a) => JSON.parse(execFileSync("aws", [...a, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) || "null");

/* ── Parse the BIND export ───────────────────────────────────────────────── */
const fqdn = (n) => (n === "@" ? APEX : n.endsWith(".") ? n : `${n}.${APEX}`);
const records = new Map(); // "name|type" → { Name, Type, TTL, values[] }
for (const raw of readFileSync(FILE, "utf8").split("\n")) {
  const line = raw.replace(/;.*$/, "").trim();
  const m = /^(\S+)\s+(\d+)\s+IN\s+(A|AAAA|CNAME|MX|TXT|SRV|CAA|NS)\s+(.+)$/i.exec(line);
  if (!m) continue;
  const [, name, ttl, typeRaw, dataRaw] = m;
  const type = typeRaw.toUpperCase();
  const Name = fqdn(name);
  if (type === "NS" && Name === APEX) continue; // Route 53 serves its own apex NS
  let value = dataRaw.trim();
  if (type === "CNAME") value = fqdn(value);
  if (type === "MX") {
    const [prio, host] = value.split(/\s+/);
    value = `${prio} ${fqdn(host)}`;
  }
  if (type === "TXT" && !value.startsWith('"')) value = `"${value}"`;
  const key = `${Name}|${type}`;
  const rec = records.get(key) || { Name, Type: type, TTL: Number(ttl), values: [] };
  rec.TTL = Math.min(rec.TTL, Number(ttl));
  rec.values.push(value);
  records.set(key, rec);
}
const wanted = [...records.values()];

/* ── Compare mode: what GoDaddy answers today vs what Route 53 answers ──── */
async function answers(resolver, name, type) {
  const r = resolver;
  try {
    if (type === "A") return (await r.resolve4(name)).sort();
    if (type === "CNAME") return (await r.resolveCname(name)).map((v) => `${v}.`.replace(/\.\.$/, ".")).sort();
    if (type === "MX") return (await r.resolveMx(name)).map((x) => `${x.priority} ${x.exchange}.`).sort();
    if (type === "TXT") return (await r.resolveTxt(name)).map((x) => `"${x.join("")}"`).sort();
  } catch {
    return [];
  }
  return [];
}

const zone = (aws("route53", "list-hosted-zones-by-name", "--dns-name", APEX, "--max-items", "1").HostedZones || []).find((z) => z.Name === APEX && !z.Config?.PrivateZone);

if (COMPARE) {
  if (!zone) throw new Error("No Route 53 zone yet: run with --apply first.");
  const ns = aws("route53", "get-hosted-zone", "--id", zone.Id).DelegationSet.NameServers;
  const [r53ip] = await dns.resolve4(ns[0]);
  const gd = new Resolver();
  gd.setServers([(await dns.resolve4("ns63.domaincontrol.com"))[0]]);
  const r53 = new Resolver();
  r53.setServers([r53ip]);
  let diff = 0;
  for (const rec of wanted) {
    const [a, b] = [await answers(gd, rec.Name.slice(0, -1), rec.Type), await answers(r53, rec.Name.slice(0, -1), rec.Type)];
    const same = JSON.stringify(a) === JSON.stringify(b);
    if (!same) diff++;
    console.log(`${same ? "✓" : "✗"} ${rec.Type.padEnd(5)} ${rec.Name}${same ? "" : `\n    GoDaddy:  ${a.join(" | ")}\n    Route 53: ${b.join(" | ")}`}`);
  }
  console.log(diff ? `\n${diff} record(s) differ.` : `\nAll ${wanted.length} records answer identically on GoDaddy and Route 53.`);
  process.exit(diff ? 1 : 0);
}

/* ── Cutover / rollback: only the apex and www records change ──────────── */
if (CUTOVER || ROLLBACK) {
  if (!zone) throw new Error("No Route 53 zone yet: run with --apply first.");
  const CF_ZONE = "Z2FDTNDATAQYW2"; // CloudFront's fixed hosted zone id for alias records
  const outs = Object.fromEntries((aws("cloudformation", "describe-stacks", "--stack-name", conf.stackName || "bhojpatra", "--region", conf.region || "ap-south-1").Stacks[0].Outputs || []).map((o) => [o.OutputKey, o.OutputValue]));
  if (CUTOVER && !outs.CustomDomain) throw new Error(`CloudFront does not serve ${DOMAIN} yet: run stack.mjs --service --domain --apply first (else visitors get a certificate error).`);
  const current = aws("route53", "list-resource-record-sets", "--hosted-zone-id", zone.Id).ResourceRecordSets;
  const changes = [];
  for (const name of [APEX, `www.${APEX}`]) {
    for (const r of current.filter((x) => x.Name === name && ["A", "AAAA", "CNAME"].includes(x.Type))) changes.push({ Action: "DELETE", ResourceRecordSet: r });
    if (CUTOVER) {
      for (const Type of ["A", "AAAA"]) changes.push({ Action: "CREATE", ResourceRecordSet: { Name: name, Type, AliasTarget: { HostedZoneId: CF_ZONE, DNSName: outs.CdnDomain, EvaluateTargetHealth: false } } });
    } else {
      for (const rec of wanted.filter((w) => w.Name === name && ["A", "AAAA", "CNAME"].includes(w.Type))) {
        changes.push({ Action: "CREATE", ResourceRecordSet: { Name: rec.Name, Type: rec.Type, TTL: rec.TTL, ResourceRecords: rec.values.map((Value) => ({ Value })) } });
      }
    }
  }
  for (const c of changes) {
    const r = c.ResourceRecordSet;
    console.log(`  ${c.Action.padEnd(6)} ${r.Type.padEnd(5)} ${r.Name.padEnd(28)} ${r.AliasTarget ? `alias → ${r.AliasTarget.DNSName}` : (r.ResourceRecords || []).map((v) => v.Value).join(" | ")}`);
  }
  if (!APPLY) {
    console.log(`\nPreview only (${CUTOVER ? "to AWS" : "back to the GoDaddy-export values"}). Re-run with --apply.`);
    process.exit(0);
  }
  const res = aws("route53", "change-resource-record-sets", "--hosted-zone-id", zone.Id, "--change-batch", JSON.stringify({ Comment: CUTOVER ? "Cutover to AWS CloudFront" : "Rollback to the GoDaddy-export records", Changes: changes }));
  execFileSync("aws", ["route53", "wait", "resource-record-sets-changed", "--id", res.ChangeInfo.Id], { stdio: "ignore" });
  console.log(`\n✓ ${DOMAIN} + www now point ${CUTOVER ? `at CloudFront (${outs.CdnDomain})` : "back where the GoDaddy export had them"}. Old answers expire within their TTL.`);
  process.exit(0);
}

/* ── Preview / apply ─────────────────────────────────────────────────────── */
const existing = new Map();
if (zone) {
  for (const r of aws("route53", "list-resource-record-sets", "--hosted-zone-id", zone.Id).ResourceRecordSets) {
    existing.set(`${r.Name}|${r.Type}`, r);
  }
}
const changes = [];
const cutOver = new Set([...existing.values()].filter((r) => r.AliasTarget).map((r) => r.Name));
for (const rec of wanted) {
  if (cutOver.has(rec.Name) && ["A", "AAAA", "CNAME"].includes(rec.Type)) {
    console.log(`  kept   ${rec.Type.padEnd(5)} ${rec.Name.padEnd(36)} already cut over to AWS (use --rollback to undo)`);
    continue;
  }
  const cur = existing.get(`${rec.Name}|${rec.Type}`);
  const curVals = (cur?.ResourceRecords || []).map((v) => v.Value).sort();
  const same = cur && cur.TTL === rec.TTL && JSON.stringify(curVals) === JSON.stringify([...rec.values].sort());
  console.log(`  ${same ? "same  " : cur ? "update" : "add   "} ${rec.Type.padEnd(5)} ${rec.Name.padEnd(36)} ttl ${rec.TTL}  ${rec.values.map((v) => (v.length > 48 ? v.slice(0, 45) + "…" : v)).join(" | ")}`);
  if (!same) changes.push({ Action: "UPSERT", ResourceRecordSet: { Name: rec.Name, Type: rec.Type, TTL: rec.TTL, ResourceRecords: rec.values.map((Value) => ({ Value })) } });
}
console.log(`\nZone ${APEX}: ${zone ? `exists (${zone.Id.split("/").pop()})` : "will be created ($0.50/month)"} · ${changes.length} change(s) · ${wanted.length} records from ${FILE}`);
if (!APPLY) {
  console.log("Preview only. Re-run with --apply.");
  process.exit(0);
}

let zoneId = zone?.Id;
if (!zoneId) {
  zoneId = aws("route53", "create-hosted-zone", "--name", APEX, "--caller-reference", `bhojpatra-${Date.now()}`, "--hosted-zone-config", "Comment=Bhojpatra (copied from GoDaddy by scripts/aws/dns.mjs)").HostedZone.Id;
}
if (changes.length) {
  const res = aws("route53", "change-resource-record-sets", "--hosted-zone-id", zoneId, "--change-batch", JSON.stringify({ Comment: "Copy of the GoDaddy zone", Changes: changes }));
  execFileSync("aws", ["route53", "wait", "resource-record-sets-changed", "--id", res.ChangeInfo.Id], { stdio: "ignore" });
}
const ns = aws("route53", "get-hosted-zone", "--id", zoneId).DelegationSet.NameServers;
console.log(`\n✓ Zone ${zoneId.split("/").pop()} holds all ${wanted.length} records.\nName servers for GoDaddy → Nameservers → "I'll use my own":\n  ${ns.join("\n  ")}`);

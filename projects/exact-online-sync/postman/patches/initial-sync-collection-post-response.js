// IS-FIELDS-03: validate only identity, row version and the five hashed customer values.
const cv = pm.collectionVariables;
const phase = pm.info.requestName.startsWith("IS-01") || pm.info.requestName.startsWith("IS-02") ? "inventory" : "delta";
const lower = String(cv.get(phase + "_lower"));
function digits(v) { return /^(0|[1-9][0-9]*)$/.test(String(v)); }
function greater(a,b) { return a.length > b.length || (a.length === b.length && a > b); }
function check(ok,message) { if (!ok) throw new Error(message); }
function validateNext(url) {
  const prefixes=["https://start.exactonline.nl/api/v1/2611356/sync/CRM/Accounts?", "https://start.exactonline.nl/api/v1/2611356/sync/crm/Accounts?"];
  const prefix=prefixes.find(value => typeof url === "string" && url.startsWith(value));
  check(Boolean(prefix) && !/[\r\n#]/.test(url), "Unexpected continuation destination");
  const query={};
  url.slice(prefix.length).split("&").forEach(pair => {
    const i=pair.indexOf("="); check(i > 0,"Invalid continuation query");
    const key=decodeURIComponent(pair.slice(0,i));
    check(["$filter","$select","$skiptoken"].includes(key) && !(key in query),"Unverified continuation query key");
    query[key]=decodeURIComponent(pair.slice(i+1).replace(/\+/g," "));
  });
  check(query.$filter === "Timestamp gt " + lower,"Continuation changed or omitted Timestamp filter");
  check(typeof query.$skiptoken === "string" && query.$skiptoken.length > 0,"Missing continuation token");
  if ("$select" in query) check(query.$select === cv.get("account_select"),"Continuation changed selected properties");
}
pm.test("IS HTTP status is exactly 200", () => pm.response.to.have.status(200));
try {
  check(pm.response.code === 200,"HTTP response not usable");
  // Tokenize strings/numbers before JSON.parse so Int64 literals never round through IEEE-754.
  const text=pm.response.text().replace(/"(?:\\.|[^"\\])*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/g, token => {
    if (/^-?[0-9]+$/.test(token)) {
      const abs=token.replace(/^-/ ,"");
      if (abs.length > 16 || (abs.length === 16 && abs > "9007199254740991")) return JSON.stringify(token);
    }
    return token;
  });
  const body=JSON.parse(text);
  check(body && typeof body === "object" && !Array.isArray(body) && body.d && typeof body.d === "object" && !Array.isArray(body.d) && Array.isArray(body.d.results),"Expected object d with array d.results; report sanitized shape, do not broaden parser");
  check(!Object.prototype.hasOwnProperty.call(body,"__next"),"Unverified root continuation");
  const rows=body.d.results;
  check(rows.length <= 1000,"Documented page limit exceeded");
  let max=String(cv.get(phase + "_max"));
  const ids=new Set();
  rows.forEach(row => {
    check(row && typeof row === "object" && !Array.isArray(row),"Account must be an object");
    check(typeof row.ID === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.ID),"Invalid/missing account UUID");
    check(!ids.has(row.ID.toLowerCase()),"Duplicate UUID within one page; inspect concurrent change behavior"); ids.add(row.ID.toLowerCase());
    ["Code","Name"].forEach(k => check(typeof row[k] === "string","Missing/wrong string property " + k));
    ["AddressLine1","Postcode","City"].forEach(k => check(Object.prototype.hasOwnProperty.call(row,k) && (row[k] === null || typeof row[k] === "string"),"Missing/wrong nullable string property " + k));
    check((typeof row.Timestamp === "string" || (typeof row.Timestamp === "number" && Number.isSafeInteger(row.Timestamp))) && digits(row.Timestamp),"Timestamp must be exactly preserved decimal digits");
    const version=String(row.Timestamp); check(greater(version,lower),"Timestamp did not pass the requested lower bound");
    if (greater(version,max)) max=version;
  });
  const hasNext=Object.prototype.hasOwnProperty.call(body.d,"__next");
  let next="";
  const seen=JSON.parse(cv.get(phase + "_seen_urls") || "[]");
  const current=pm.variables.replaceIn(pm.request.url.toString());
  seen.push(current);
  if (hasNext) {
    next=body.d.__next; validateNext(next);
    check(!seen.includes(next),"Repeated continuation URL");
    check(rows.length > 0,"Empty page with continuation needs explicit review");
  }
  // Save state only after the entire page validates. No account bodies are retained here.
  const pages=Number(cv.get(phase + "_pages") || 0)+1;
  const count=Number(cv.get(phase + "_rows") || 0)+rows.length;
  cv.set(phase + "_max",max); cv.set(phase + "_pages",String(pages)); cv.set(phase + "_rows",String(count));
  cv.set(phase + "_seen_urls",JSON.stringify(seen)); cv.set(phase + "_next_url",next);
  cv.set(phase + "_complete",hasNext ? "NO" : "YES");
  if (!hasNext) cv.set(phase + "_watermark",max);
  cv.set("last_summary",JSON.stringify({phase,httpStatus:pm.response.code,page:pages,rowsThisPage:rows.length,totalRows:count,hasNext,complete:!hasNext}));
  pm.test("IS page shape, selected fields, Int64 and continuation validate",() => pm.expect(true).to.eql(true));
} catch (error) {
  cv.set(phase + "_complete","NO");
  cv.set("last_summary",JSON.stringify({phase,httpStatus:pm.response.code,validated:false}));
  pm.test("IS page shape, selected fields, Int64 and continuation validate",() => { throw error; });
}
// Stop further requests at either zero remaining or HTTP 429; current valid page stays saved.
const daily=pm.response.headers.get("X-RateLimit-Remaining");
const minute=pm.response.headers.get("X-RateLimit-Minutely-Remaining");
if (pm.response.code === 429 || String(daily) === "0" || String(minute) === "0") {
  const deadlines=[];
  if (String(daily) === "0") {
    const reset=Number(pm.response.headers.get("X-RateLimit-Reset"));
    if (reset > Date.now()) deadlines.push(reset); else cv.set("operator_pause","YES");
  }
  if (String(minute) === "0") {
    const reset=Number(pm.response.headers.get("X-RateLimit-Minutely-Reset"));
    deadlines.push(reset > Date.now() ? reset : Date.now()+60000);
  }
  if (pm.response.code === 429 && String(daily) !== "0" && String(minute) !== "0") cv.set("operator_pause","YES");
  if (deadlines.length) cv.set("pause_until_ms",String(Math.max(...deadlines)));
}

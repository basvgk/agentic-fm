// IS-FIELDS-03: seven-field customer inventory; preserve the verified CRM/crm paging checks.
const name = pm.info.requestName;
const initial = name.startsWith("IS-01");
const delta = name.startsWith("IS-03");
const phase = name.startsWith("IS-01") || name.startsWith("IS-02") ? "inventory" : "delta";
const cv = pm.collectionVariables;
function stop(message) { console.warn(message); pm.execution.skipRequest(); throw new Error(message); }
if (pm.request.method !== "GET") stop("Read-only collection: GET required.");
if (String(pm.variables.get("base_url")) !== "https://start.exactonline.nl" || String(pm.variables.get("division")) !== "2611356") stop("Use the existing local environment with base_url https://start.exactonline.nl and division 2611356.");
const accountSelect = "Timestamp,ID,Code,Name,AddressLine1,Postcode,City";
if (cv.get("account_select") !== accountSelect) {
  if (!initial) stop("Selection changed: send IS-01 to start the seven-field inventory before continuing.");
  cv.set("account_select", accountSelect); cv.set("restart_inventory", "YES");
}
const paused = Number(cv.get("pause_until_ms") || 0);
if (cv.get("operator_pause") === "YES" || paused > Date.now()) stop("Quota pause active. Honor reset or review the saved quota summary before clearing operator_pause.");
if (initial) {
  const retryUnacceptedFirstPage = cv.get("inventory_complete") !== "YES" && Number(cv.get("inventory_pages") || 0) === 0 && !cv.get("inventory_next_url");
  if (cv.get("inventory_started") === "YES" && cv.get("restart_inventory") !== "YES" && !retryUnacceptedFirstPage) stop("Inventory already started. Continue IS-02; to deliberately restart set restart_inventory=YES.");
  cv.set("inventory_started", "YES"); cv.set("restart_inventory", "NO");
  cv.set("inventory_complete", "NO"); cv.unset("inventory_watermark");
  cv.set("delta_complete", "NO"); cv.unset("delta_watermark"); cv.unset("delta_started");
}
if (delta && cv.get("inventory_complete") !== "YES") stop("Complete inventory with IS-01/IS-02 first.");
if (delta && cv.get("delta_started") === "YES" && cv.get("restart_delta") !== "YES") stop("Delta already started. Continue IS-04; set restart_delta=YES only for a deliberate new/repeated delta read.");
if (initial || delta) {
  const lower = initial ? "1" : String(cv.get("inventory_watermark"));
  cv.set(phase + "_lower", lower); cv.set(phase + "_max", lower);
  cv.set(phase + "_pages", "0"); cv.set(phase + "_rows", "0");
  cv.set(phase + "_complete", "NO"); cv.set(phase + "_seen_urls", "[]");
  cv.unset(phase + "_next_url");
  if (delta) { cv.set("delta_started", "YES"); cv.set("restart_delta", "NO"); }
} else if (!cv.get(phase + "_next_url") || cv.get(phase + "_complete") === "YES") stop("No validated continuation is pending. Do not send this request.");
const rawUrl = pm.variables.replaceIn(pm.request.url.toString());
const resources = ["https://start.exactonline.nl/api/v1/2611356/sync/CRM/Accounts?", "https://start.exactonline.nl/api/v1/2611356/sync/crm/Accounts?"];
if (!resources.some(prefix => rawUrl.startsWith(prefix)) || /[\r\n#]/.test(rawUrl)) stop("Unexpected request destination.");
if (JSON.parse(cv.get(phase + "_seen_urls") || "[]").includes(rawUrl)) stop("Repeated page URL: inspect state before retrying.");

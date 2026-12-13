// Usage:
//   npm run clear-cache              # delete every cached LLM result
//   npm run clear-cache -- 学习       # delete only the entries for one query
// Safe to run while the server is up. Reload the page afterwards, because the browser keeps
// its own in-memory copy until then.
import { clearCache } from "../src/cache.ts";

const query = process.argv.slice(2).join(" ").trim() || undefined;
const n = clearCache(query);
console.log(query ? `Deleted ${n} cached entr${n === 1 ? "y" : "ies"} for "${query}".` : `Deleted ${n} cached entr${n === 1 ? "y" : "ies"}.`);

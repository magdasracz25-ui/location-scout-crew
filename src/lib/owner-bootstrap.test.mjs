import { afterAll, beforeAll, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { chmodSync, chownSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Run the real migration and signup trigger against isolated fixture tables,
// never against Lovable Cloud or real auth accounts. Requires PostgreSQL CLIs.
const dir = mkdtempSync(join(tmpdir(), "nullzone-owner-test-"));
const isRoot = process.getuid?.() === 0;
const env = { ...process.env, PGHOST: dir, PGPORT: "55439", PGUSER: isRoot ? "nobody" : process.env.USER, PGDATABASE: "postgres" };
const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const pg = (cmd, args) => {
  // Resolve packaged CLI symlinks so PostgreSQL can locate its shared modules.
  const binary = realpathSync(run("which", [cmd]).trim());
  return isRoot ? run("runuser", ["-u", "nobody", "--", binary, ...args]) : run(binary, args);
};
const sql = (query) => run("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-At", "-c", query]).trim();
const migration = readFileSync(new URL("../../drizzle/migrations/0012_first_account_owner.sql", import.meta.url), "utf8").replaceAll("auth.users", "public.fixture_accounts");
const first = "10000000-0000-0000-0000-000000000001";
let started = false;
const second = "10000000-0000-0000-0000-000000000002";
const account = (id) => `INSERT INTO public.fixture_accounts(id,email,raw_user_meta_data) VALUES ('${id}','explorer@example.invalid','{"username":"Explorer"}');`;
const setup = `
 CREATE TYPE public.app_role AS ENUM ('owner','admin','user');
 CREATE TABLE public.fixture_accounts(id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now());
 CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES public.fixture_accounts ON DELETE CASCADE, username text);
 CREATE TABLE public.user_roles(user_id uuid REFERENCES public.fixture_accounts ON DELETE CASCADE, role public.app_role, UNIQUE(user_id,role));
`;
const trigger = `CREATE TRIGGER fixture_signup AFTER INSERT ON public.fixture_accounts FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`;
const check = (before, actions, query) => sql(`BEGIN; ${setup} ${before} ${migration} ${trigger} ${actions} ${query} ROLLBACK;`).split("\n").filter((line) => !/^(BEGIN|ROLLBACK|CREATE|ALTER|REVOKE|GRANT|COMMENT|INSERT|DELETE)/.test(line));

beforeAll(() => {
  if (isRoot) { chownSync(dir, 65534, 65534); chmodSync(dir, 0o700); }
  pg("initdb", ["-D", join(dir, "data"), "-A", "trust", "--no-locale"]);
  pg("pg_ctl", ["-D", join(dir, "data"), "-l", join(dir, "server.log"), "-o", `-k ${dir} -p 55439 -h ''`, "-w", "start"]);
  started = true;
  sql("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
});
afterAll(() => {
  try { if (started) pg("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]); }
  finally { rmSync(dir, { recursive: true, force: true }); }
});

test("first registration is owner and second registration is user", () => {
  expect(check("", account(first) + account(second), "SELECT role FROM public.user_roles ORDER BY user_id;")).toEqual(["owner", "user"]);
});
test("existing accounts prevent a new registration from claiming owner", () => {
  const existing = account(first) + `INSERT INTO public.user_roles VALUES ('${first}', 'owner');`;
  expect(check(existing, account(second), "SELECT role FROM public.user_roles ORDER BY user_id;")).toEqual(["owner", "user"]);
});
test("deleting the first account does not reopen ownership", () => {
  const actions = account(first) + `DELETE FROM public.fixture_accounts WHERE id='${first}';` + account(second);
  expect(check("", actions, "SELECT role FROM public.user_roles;")).toEqual(["user"]);
});
test("clients cannot modify the first-account claim or execute signup trigger", () => {
  const query = `SELECT has_table_privilege('authenticated','public.owner_bootstrap','INSERT'), has_table_privilege('anon','public.owner_bootstrap','SELECT'), has_function_privilege('authenticated','public.handle_new_user()','EXECUTE');`;
  expect(check("", "", query)).toEqual(["f|f|f"]);
});
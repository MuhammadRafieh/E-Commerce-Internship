/* Deployment guard: catches the class of bug where the Vercel function and
   the local server drift apart, so a route works locally but 404s in
   production. Also asserts the function can actually be imported, which fails
   when a dependency is missing from api/package.json.

   Run: npm run verify:deploy
*/
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')

const mounts = (file) => {
  const src = readFileSync(resolve(root, file), 'utf8')
  const found = new Set()
  for (const m of src.matchAll(/app\.use\(\s*'([^']+)'/g)) found.add(m[1])
  return found
}

const local = mounts('backend/server.js')
const serverless = mounts('api/index.js')

let failed = 0

console.log('route parity (backend/server.js -> api/index.js)')
for (const route of [...local].sort()) {
  if (serverless.has(route)) {
    console.log(`  OK    ${route}`)
  } else {
    failed++
    console.log(`  FAIL  ${route}  not mounted in api/index.js`)
  }
}

for (const route of [...serverless].sort()) {
  if (!local.has(route)) console.log(`  note  ${route}  only in api/index.js`)
}

console.log('\nimport check (api/index.js must resolve every dependency)')
try {
  await import(pathToFileURL(resolve(root, 'api', 'index.js')).href)
  console.log('  OK    api/index.js imported cleanly')
} catch (err) {
  failed++
  console.log(`  FAIL  ${err.code || ''} ${err.message.split('\n')[0]}`)
}

/* Dependency declaration parity.
   The import check above is a FALSE PASS for anything resolvable from
   backend/node_modules. `@upstash/redis` was reachable locally while missing
   from api/package.json, and vercel.json installs the function with
   `npm install --prefix api` — so the production cold start would have thrown
   MODULE_NOT_FOUND and taken the whole API down, with a green local check.

   This compares declarations instead of resolvability, which is what actually
   determines what gets installed on Vercel. */
const declaredIn = (pkgPath) =>
  new Set(
    Object.keys(
      JSON.parse(readFileSync(resolve(root, pkgPath), 'utf8')).dependencies || {},
    ),
  )

const backendDeps = declaredIn('backend/package.json')
const apiDeps = declaredIn('api/package.json')

/* Node builtins and relative paths need no declaration. */
const BUILTIN_PREFIXES = ['node:']

console.log('\ndependency parity (every backend dependency must be declared in api/)')
let depProblems = 0
for (const dep of [...backendDeps].sort()) {
  if (BUILTIN_PREFIXES.some((p) => dep.startsWith(p))) continue
  if (apiDeps.has(dep)) {
    console.log(`  OK    ${dep}`)
  } else {
    depProblems++
    failed++
    console.log(
      `  FAIL  ${dep}  used by backend code reachable from api/index.js but ` +
        'not in api/package.json — it will not be installed on Vercel',
    )
  }
}

if (depProblems === 0) console.log('  all backend dependencies are declared in api/')

console.log(
  `\n${failed === 0 ? 'deployment surface looks consistent' : `${failed} problem(s) found`}`,
)
process.exit(failed === 0 ? 0 : 1)

import assert from "node:assert/strict"
import test from "node:test"
import { isVolatile, updateVolatile } from "@deepseek-ai/cosmokit"
import { apply, Config } from "../index.js"

function harness(config) {
  const state = { provider: undefined }
  const ctx = {
    web: {
      registerSearchProvider(provider) {
        state.provider = provider
        return () => {}
      },
    },
    effect(fn) {
      return fn()
    },
    get: (name) => (name === "credentials"
      ? { resolve: async (ref) => (ref.startsWith("MISSING") ? undefined : { value: `key-${ref}` }) }
      : undefined),
    logger: { debug() {} },
  }
  apply(ctx, config)
  return state.provider
}

function response(status, body) {
  return {
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  }
}

test("the configuration schema has the documented defaults", () => {
  const config = Config({})
  assert.ok(Object.values(config).every(isVolatile))
  assert.deepEqual(Object.fromEntries(Object.entries(config).map(([k, ref]) => [k, ref.get()])),
    { sources: [], width: 2, order: "listed", perSourceSeconds: 10 })
})

test("an unconfigured provider stays selectable and explains what is missing", async () => {
  delete process.env.SEARCH_MIX_SOURCES
  const provider = harness(Config({}))
  assert.equal(provider.id, "search-mix")
  assert.equal(provider.available(), true)
  assert.match(provider.description.zh, /尚未配置/)
  await assert.rejects(provider.search({ query: "q" }), /at least two sources.*SEARCH_MIX_SOURCES/)
})

test("one configured source is an actionable error, not a hidden provider", async () => {
  const provider = harness(Config({ sources: [{ vendor: "you", apiKeyEnvs: [], baseURL: "" }] }))
  assert.equal(provider.available(), true)
  await assert.rejects(provider.search({ query: "q" }), /at least two sources/)
})

test("a configured provider projects merged pages into the web seam source shape", async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (url) => {
    if (url.startsWith("https://one.test")) {
      return response(200, { results: [{ url: "https://a.com/1", title: "a1", content: "A1" }, { url: "https://a.com/2", title: "a2", content: "A2" }] })
    }
    return response(200, { results: [{ url: "https://b.com/1", title: "b1", content: "B1" }, { url: "https://a.com/1", title: "a1", content: "A1 dup" }] })
  }
  try {
    const provider = harness(Config({
      sources: [
        { vendor: "tavily", apiKeyEnvs: ["KEY_ONE"], baseURL: "https://one.test" },
        { vendor: "tavily", apiKeyEnvs: ["KEY_TWO"], baseURL: "https://two.test" },
      ],
    }))
    const result = await provider.search({ query: "q", maxResults: 4 })
    assert.equal(result.truncated, false)
    assert.deepEqual(result.sources.map((s) => s.url), ["https://a.com/1", "https://b.com/1", "https://a.com/2"])
    assert.equal(result.sources[0].snippet, "A1")
    assert.equal(result.sources[0].summary, "A1")
  } finally {
    globalThis.fetch = original
  }
})

test("a missing credential is reported with where to store it", async () => {
  const provider = harness(Config({
    sources: [
      { vendor: "tavily", apiKeyEnvs: ["MISSING_A"], baseURL: "https://a.test" },
      { vendor: "tavily", apiKeyEnvs: ["MISSING_B"], baseURL: "https://b.test" },
    ],
  }))
  await assert.rejects(provider.search({ query: "q" }), /no credential value.*\$DSH_HOME\/\.env/)
})
test("live settings edits update the existing provider; only credential references are retained", async () => {
  delete process.env.SEARCH_MIX_SOURCES
  const config = Config({})
  const provider = harness(config)
  assert.match(provider.description.zh, /尚未配置/)
  const saved = Config({
    width: 2, order: "listed", perSourceSeconds: 3,
    sources: [
      { vendor: "tavily", apiKeyEnvs: ["REF_ONE"], baseURL: "https://one.test" },
      { vendor: "tavily", apiKeyEnvs: ["REF_TWO"], baseURL: "https://two.test" },
    ],
  })
  for (const key of Object.keys(config)) updateVolatile(config[key], saved[key])
  assert.doesNotMatch(provider.description.zh, /尚未配置/)
  assert.deepEqual(config.sources.get().map(s => s.apiKeyEnvs), [["REF_ONE"], ["REF_TWO"]])
  const original = globalThis.fetch
  try {
    globalThis.fetch = async (url) => response(200, { results: [{ url: url + "/page", title: "title", content: "text" }] })
    const result = await provider.search({ query: "q" })
    assert.equal(result.sources.length, 2)
    assert.ok(result.sources[0].url.startsWith("https://one.test"))
    assert.ok(result.sources[1].url.startsWith("https://two.test"))
  } finally {
    globalThis.fetch = original
  }
})

test("provider also accepts plain configuration objects", async () => {
  delete process.env.SEARCH_MIX_SOURCES
  const provider = harness({ sources: [], width: 2, order: "listed", perSourceSeconds: 10 })
  assert.match(provider.description.zh, /尚未配置/)
  await assert.rejects(provider.search({ query: "q" }), /at least two sources/)
})

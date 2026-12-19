import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

const root = join(import.meta.dirname, "../../..");

type Plugin = string | [string, Record<string, unknown>];

const plugins = (JSON.parse(readFileSync(join(root, ".releaserc.json"), "utf8")) as { plugins: Plugin[] }).plugins;

const named = (name: string) => plugins.find((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === name);

test(".releaserc.json makes a draft GitHub Release, which release.yml's publish job puts the installers on and publishes", () => {
  const github = named("@semantic-release/github");

  expect(github).toBeDefined();
  expect(Array.isArray(github) && github[1].draftRelease).toBe(true);
});

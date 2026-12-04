import ts from "typescript";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const target = path.resolve(".sites-runtime/tests");
for (const source of [
  "features/books/catalog.ts",
  "features/books/recommendations.ts",
  "tests/recommendations.test.ts",
]) {
  const text = await readFile(source, "utf8");
  const compiled = ts
    .transpileModule(text, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace(
      /(from\s+['"])(\.[^'"]+)(['"])/g,
      (_, a, b, c) => a + b + ".js" + c,
    );
  const dest = path.join(target, source.replace(/\.ts$/, ".js"));
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, compiled);
}
await import(
  pathToFileURL(path.join(target, "tests/recommendations.test.js")).href
);

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { test } from "node:test";

const apiPath = fileURLToPath(new URL("../src/lib/touchline/api.ts", import.meta.url));
const publicTokenHandlers = new Set([
  "publicSignDelivery",
  "publicAcceptQuote",
  "publicAcceptRateCard",
  "publicSignJobCard",
  "loadPublic",
]);

function isServerFunction(initializer) {
  let node = initializer;
  while (ts.isCallExpression(node)) {
    if (ts.isIdentifier(node.expression) && node.expression.text === "createServerFn") {
      return true;
    }
    if (!ts.isPropertyAccessExpression(node.expression)) return false;
    node = node.expression.expression;
  }
  return false;
}

function hasAuthMiddleware(initializer) {
  let found = false;
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "middleware" &&
      node.arguments.some(
        (argument) =>
          ts.isArrayLiteralExpression(argument) &&
          argument.elements.some(
            (element) => ts.isIdentifier(element) && element.text === "authMiddleware",
          ),
      )
    ) {
      found = true;
    }
    node.forEachChild(visit);
  };
  visit(initializer);
  return found;
}

test("Touchline server functions require auth except public token handlers", async () => {
  const source = await readFile(apiPath, "utf8");
  const sourceFile = ts.createSourceFile(apiPath, source, ts.ScriptTarget.Latest, true);
  const serverFunctions = [];

  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      if (!isServerFunction(declaration.initializer)) continue;
      serverFunctions.push({
        name: declaration.name.text,
        authenticated: hasAuthMiddleware(declaration.initializer),
      });
    }
  }

  const unauthenticated = serverFunctions
    .filter((handler) => !handler.authenticated)
    .map((handler) => handler.name)
    .sort();
  assert.deepEqual(unauthenticated, [...publicTokenHandlers].sort());
});

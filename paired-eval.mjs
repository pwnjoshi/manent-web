import fs from "node:fs";
import { combine } from "./cloud-combine.js";
import { renderCloud } from "./cloud-text.js";
for (const [id, path] of [
  ["IN1009", "film/new/"],
  ["EN2006a", "film/"],
]) {
  const file = "film/cloud/" + id;
  if (!fs.existsSync(file + "-gb.json")) continue;
  const items = (s) =>
    JSON.parse(fs.readFileSync(file + s + ".json")).results.items;
  fs.writeFileSync(path + "gb.txt", renderCloud(items("-gb")));
  fs.writeFileSync(
    path + "paired.txt",
    renderCloud(combine(items(""), items("-gb"))),
  );
}

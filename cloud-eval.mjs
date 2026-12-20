import fs from "node:fs";
import { renderCloud } from "./cloud-text.js";
for (const [id, path] of [
  ["IN1009", "film/new/"],
  ["EN2006a", "film/"],
]) {
  if (!fs.existsSync("film/cloud/" + id + ".json")) continue;
  fs.writeFileSync(
    path + "aws.txt",
    renderCloud(
      JSON.parse(fs.readFileSync("film/cloud/" + id + ".json")).results.items,
    ),
  );
}

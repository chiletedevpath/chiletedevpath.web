import { writeFileSync } from "node:fs";
import { sourceTopics } from "../src/data/source-topics.js";
import { prepareTopic } from "./prepare-learning-topic.mjs";

const topics = sourceTopics.slice(2);
const sql = topics.map((topic) => prepareTopic(topic.id, false, topic.id, false)).join("\n");
writeFileSync(
  new URL("../.local-content/programming-expansion-import.sql", import.meta.url),
  `begin;\nset local statement_timeout = '30s';\n${sql}\ncommit;\n`,
  "utf8",
);
console.log(`Prepared one atomic import: ${topics.length} topics. Not uploaded.`);

// Compatibility entry point for the first topic and its existing local filenames.
import { prepareTopic } from "./prepare-learning-topic.mjs";
prepareTopic("programming-console", process.argv.includes("--check"), "console");

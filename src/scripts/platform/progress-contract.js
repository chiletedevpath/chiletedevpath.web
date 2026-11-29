import { getLearningActivity } from "../../data/learning-catalog.js";

export function normalizeActivityProgress(value, subject, activityId) {
  const activity = getLearningActivity(activityId);
  const contract = activity?.progress;
  const row = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (
    !subject ||
    !contract ||
    !row ||
    row.user_id !== subject ||
    row.activity_id !== activity.id ||
    row.activity_version !== activity.version ||
    !contract.checkpoints.includes(row.checkpoint) ||
    !["in_progress", "completed"].includes(row.state) ||
    !Number.isSafeInteger(row.revision) ||
    row.revision < 1 ||
    row.reporting !== contract.reporting ||
    typeof row.updated_at !== "string" ||
    !Number.isFinite(Date.parse(row.updated_at)) ||
    (row.state === "completed" && row.checkpoint !== contract.checkpoints.at(-1))
  )
    throw new Error("Invalid progress response");
  return {
    checkpoint: row.checkpoint,
    state: row.state,
    revision: row.revision,
    updatedAt: row.updated_at,
  };
}

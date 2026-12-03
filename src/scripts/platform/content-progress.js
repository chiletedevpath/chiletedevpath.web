import { getLearningActivity } from "../../data/learning-catalog.js";
import { normalizeActivityProgress } from "./progress-contract.js";
// Uses the existing account-owned RPC, revision checks and idempotent retries.
export function initContentProgress(client, panel, activityId = "programming-variables") {
  const definition = getLearningActivity(activityId);
  if (!definition?.progress) throw new Error("Activity has no progress contract");
  const $ = (name) => panel.querySelector(`[data-practice-${name}]`);
  let epoch = 0,
    subject = null,
    current = null,
    ready = false,
    busy = false,
    attempt = null;
  const normalize = (value) => {
    return normalizeActivityProgress(value, subject, definition.id);
  };
  const render = () => {
    $("record").textContent = !ready
      ? "Avance sin consultar."
      : !current
        ? "Todavía no hay avance guardado."
        : current.state === "completed"
          ? (definition.progressLabels?.completed ?? "Práctica terminada, declarada por ti.")
          : (definition.progressLabels?.inProgress ?? "En curso · Lectura del ejemplo.");
    $("start").disabled = !ready || busy || !!current;
    $("complete").disabled = !ready || busy || current?.state === "completed";
    $("reload").disabled = !subject || busy;
    panel.dispatchEvent(
      new CustomEvent("learning:progress-state", {
        bubbles: true,
        detail: {
          activityId: definition.id,
          state: ready && subject ? current?.state || "not_started" : "unknown",
        },
      }),
    );
  };
  const reset = () => {
    epoch++;
    subject = null;
    current = null;
    ready = false;
    busy = false;
    attempt = null;
    $("status").textContent = "";
    render();
  };
  const reload = async () => {
    if (!subject || busy) return;
    const generation = epoch;
    busy = true;
    ready = false;
    render();
    try {
      const { data, error } = await client
        .from("student_progress")
        .select(
          "user_id,activity_id,activity_version,state,checkpoint,revision,updated_at,reporting",
        )
        .eq("user_id", subject)
        .eq("activity_id", definition.id)
        .eq("activity_version", definition.version)
        .maybeSingle();
      if (generation !== epoch) return;
      if (error) throw error;
      current = data === null ? null : normalize(data);
      ready = true;
      attempt = null;
      $("status").textContent = "Avance consultado.";
    } catch {
      if (generation === epoch)
        $("status").textContent = "No se pudo consultar el avance. Actualiza antes de guardar.";
    } finally {
      if (generation === epoch) {
        busy = false;
        render();
      }
    }
  };
  const save = async (completed) => {
    if (!ready || busy || !subject) return;
    const generation = epoch;
    const payload = {
      p_activity_id: definition.id,
      p_version: definition.version,
      p_checkpoint: completed
        ? definition.progress.checkpoints.at(-1)
        : definition.progress.checkpoints[0],
      p_state: completed ? "completed" : "in_progress",
      p_expected_revision: current?.revision || 0,
    };
    const signature = JSON.stringify(payload);
    if (attempt?.signature !== signature) attempt = { signature, id: crypto.randomUUID() };
    busy = true;
    render();
    try {
      const { data, error } = await client.rpc("save_activity_progress", {
        ...payload,
        p_request_id: attempt.id,
      });
      if (generation !== epoch) return;
      if (error?.code === "40001") {
        ready = false;
        throw new Error();
      }
      if (error) throw error;
      const saved = normalize(data);
      if (
        saved.revision !== payload.p_expected_revision + 1 ||
        saved.state !== payload.p_state ||
        saved.checkpoint !== payload.p_checkpoint
      )
        throw new Error();
      current = saved;
      attempt = null;
      $("status").textContent = "Guardado confirmado.";
    } catch {
      if (generation === epoch)
        $("status").textContent = ready
          ? "No se confirmó el guardado. Puedes reintentar."
          : "El avance cambió. Actualiza antes de guardar.";
    } finally {
      if (generation === epoch) {
        busy = false;
        render();
      }
    }
  };
  $("start").addEventListener("click", () => save(false));
  $("complete").addEventListener("click", () => save(true));
  $("reload").addEventListener("click", reload);
  reset();
  return {
    reset,
    activate: async (id) => {
      reset();
      subject = id;
      await reload();
    },
  };
}

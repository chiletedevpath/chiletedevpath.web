import { getLearningActivity } from "../../data/learning-catalog.js";
import { normalizeActivityProgress } from "./progress-contract.js";

const definition = getLearningActivity("fundamentals-input-process-output");
const activity = definition.id;
const version = definition.version;
const checkpoints = definition.progress.checkpoints;
const labels = {
  identify: "Identifica",
  check: "Comprueba",
  compare: "Contrasta",
  explain: "Explica",
};

export function normalizeProgress(value, subject) {
  return normalizeActivityProgress(value, subject, activity);
}

export function initLearningProgress(client, root) {
  const $ = (selector) => root.querySelector(selector);
  let active = false;
  let ready = false;
  let loading = false;
  let saving = false;
  let epoch = 0;
  let subject = null;
  let current = null;
  let pending = { checkpoint: "identify", state: "in_progress" };
  let attempt = null;
  const rank = (point) => checkpoints.indexOf(point);
  const status = (message) => {
    $("#learning-save-status").textContent = message;
    $("#learning-inline-status").textContent = message;
  };
  const dirty = () =>
    !current || pending.state !== current.state || pending.checkpoint !== current.checkpoint;
  const buttons = () => {
    root.dispatchEvent(
      new CustomEvent("learning:progress-state", {
        detail: {
          activityId: activity,
          state: active && ready && !loading ? current?.state || "not_started" : "unknown",
        },
      }),
    );
    $("#learning-save").disabled = !active || !ready || loading || saving || !dirty();
    $("#learning-reload").disabled = !active || loading || saving;
    $("#learning-open").disabled = !active || !ready || loading;
    $("#learning-open").textContent = !ready
      ? "Consultar avance para practicar"
      : current?.state === "completed"
        ? "Repasar Fundamentos →"
        : current
          ? `Continuar · ${labels[current.checkpoint]} →`
          : "Practicar Fundamentos →";
  };
  const summary = () => {
    $("#learning-record").textContent = !current
      ? "Todavía no hay un avance guardado."
      : `${current.state === "completed" ? "Recorrido terminado, declarado por ti" : `En curso · ${labels[current.checkpoint]}`} · ${new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short" }).format(new Date(current.updatedAt))}`;
  };
  const reset = () => {
    active = false;
    ready = false;
    loading = false;
    saving = false;
    subject = null;
    epoch++;
    current = null;
    pending = { checkpoint: "identify", state: "in_progress" };
    attempt = null;
    $("#learning-personal").hidden = true;
    $("#access-practice").hidden = true;
    $("#learning-record").textContent = "";
    status("");
    root.querySelector("[data-fundamentals]")?.dispatchEvent(new CustomEvent("learning:reset"));
    buttons();
  };
  const reload = async () => {
    if (!active || loading || saving) return;
    const generation = epoch;
    loading = true;
    status("Consultando tu avance…");
    buttons();
    try {
      const { data, error } = await client
        .from("student_progress")
        .select(
          "user_id,activity_id,activity_version,state,checkpoint,revision,updated_at,reporting",
        )
        .eq("activity_id", activity)
        .eq("activity_version", version)
        .eq("user_id", subject)
        .maybeSingle();
      if (generation !== epoch) return;
      if (error) throw error;
      current = data === null ? null : normalizeProgress(data, subject);
      if (
        current &&
        (current.state === "completed" || rank(current.checkpoint) > rank(pending.checkpoint))
      )
        pending = { checkpoint: current.checkpoint, state: current.state };
      ready = true;
      attempt = null;
      summary();
      status(
        dirty() && current
          ? "Tienes cambios del recorrido sin guardar."
          : "Avance consultado. Las notas y tu reflexión no se almacenan.",
      );
    } catch {
      if (generation !== epoch) return;
      ready = false;
      status(
        "No se pudo consultar el avance. Pulsa Actualizar avance antes de guardar; no se asumirá que empiezas desde cero.",
      );
    } finally {
      if (generation === epoch) {
        loading = false;
        buttons();
      }
    }
  };
  const activate = async () => {
    reset();
    const generation = epoch;
    const { data, error } = await client.auth.getUser();
    if (generation !== epoch) return;
    if (error || !data.user?.id || !data.user.email_confirmed_at) return;
    subject = data.user.id;
    active = true;
    $("#learning-personal").hidden = false;
    await reload();
  };
  root.addEventListener("learning:checkpoint", (event) => {
    if (!active || !event.target.matches("[data-fundamentals]")) return;
    const detail = event.detail;
    if (
      !detail ||
      !checkpoints.includes(detail.checkpoint) ||
      !["in_progress", "completed"].includes(detail.state)
    )
      return;
    if (pending.state === "completed" || rank(detail.checkpoint) < rank(pending.checkpoint)) return;
    pending = { checkpoint: detail.checkpoint, state: detail.state };
    if (ready && dirty() && !saving) status("Tienes cambios del recorrido sin guardar.");
    buttons();
  });
  $("#learning-open").addEventListener("click", () => {
    if (!active || !ready || loading) return;
    $("#access-practice").hidden = false;
    if (current)
      status(
        `Último punto guardado: ${labels[current.checkpoint]}. Las respuestas no se conservan; puedes volver a realizar la práctica.`,
      );
    const heading = root.querySelector("[data-fundamentals] h1");
    heading.tabIndex = -1;
    heading.focus();
    $("#access-practice").scrollIntoView({ behavior: "instant", block: "start" });
  });
  $("#learning-reload").addEventListener("click", reload);
  $("#learning-save").addEventListener("click", async () => {
    if (!active || !ready || loading || saving || !dirty()) return;
    const generation = epoch;
    const payload = {
      p_activity_id: activity,
      p_version: version,
      p_checkpoint: pending.checkpoint,
      p_state: pending.state,
      p_expected_revision: current?.revision || 0,
    };
    const signature = JSON.stringify(payload);
    if (!attempt || attempt.signature !== signature)
      attempt = { signature, requestId: crypto.randomUUID() };
    saving = true;
    status("Guardando tu avance…");
    buttons();
    try {
      const { data, error } = await client.rpc("save_activity_progress", {
        ...payload,
        p_request_id: attempt.requestId,
      });
      if (generation !== epoch) return;
      if (error) {
        if (error.code === "40001") {
          ready = false;
          status(
            "El avance cambió en otra sesión. Pulsa Actualizar avance para revisar el registro; no se sobrescribió.",
          );
          return;
        }
        throw error;
      }
      const saved = normalizeProgress(data, subject);
      if (
        saved.state !== payload.p_state ||
        saved.checkpoint !== payload.p_checkpoint ||
        saved.revision !== payload.p_expected_revision + 1
      )
        throw new Error("Unexpected save acknowledgement");
      current = saved;
      attempt = null;
      summary();
      status(
        dirty()
          ? "Guardado confirmado. Hay cambios posteriores todavía sin guardar."
          : "Guardado confirmado. Tu registro estará disponible al volver a iniciar sesión.",
      );
    } catch {
      if (generation === epoch)
        status(
          "No se confirmó el guardado. Reintenta antes de salir; no se mostrará como guardado sin confirmación.",
        );
    } finally {
      if (generation === epoch) {
        saving = false;
        buttons();
      }
    }
  });
  reset();
  return { activate, reset };
}

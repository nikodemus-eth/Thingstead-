import { useEffect, useMemo, useState } from "react";
import { useProject } from "../contexts/ProjectContext.jsx";
import { HGFS_COLUMNS } from "../hgfs/hgfs.js";
import { randomUUID } from "../utils/uuid.js";
import GlyphIcon from "./GlyphIcon.jsx";
import styles from "./HgfsPanel.module.css";

const COLUMN_LABELS = {
  ready: "Ready",
  in_progress: "In Progress",
  review: "Review",
  validation: "Validation",
  done: "Done",
};

function listToText(value) {
  return Array.isArray(value) ? value.join("\n") : "";
}

function moveIcon(column) {
  if (column === "ready") return "pending";
  if (column === "in_progress") return "guided";
  if (column === "review") return "review";
  if (column === "validation") return "gate";
  return "check";
}

export default function HgfsPanel() {
  const { state, dispatch } = useProject();
  const project = state.currentProject;
  const hgfs = project?.hgfs;
  const actorId =
    project?.project_owner || `owner:${state.settings?.deviceId || "unknown-device"}`;
  const [notice, setNotice] = useState("");
  const [intentForm, setIntentForm] = useState({
    idea_description: "",
    appetite_weeks: "4",
    constraints: "",
    originator: "",
    problem: "",
    rabbit_holes: "",
    success_criteria: "",
    shaping_doc_url: "",
    governance_epic: "",
  });
  const [cardTitle, setCardTitle] = useState("");
  const [cardArtifactId, setCardArtifactId] = useState("");
  const [receiptForm, setReceiptForm] = useState({
    adapter_id: "ACDS",
    artifact_id: "",
    input_hash: "",
    output_hash: "",
  });
  const [reviewForm, setReviewForm] = useState({
    artifact_id: "",
    reviewer_id: actorId,
    comments: "",
  });

  useEffect(() => {
    if (!hgfs?.intent) return;
    setIntentForm({
      idea_description: hgfs.intent.idea_description || "",
      appetite_weeks: String(hgfs.intent.appetite_weeks || 4),
      constraints: listToText(hgfs.intent.constraints),
      originator: hgfs.intent.originator || actorId,
      problem: hgfs.intent.problem || "",
      rabbit_holes: listToText(hgfs.intent.rabbit_holes),
      success_criteria: listToText(hgfs.intent.success_criteria),
      shaping_doc_url: hgfs.intent.shaping_doc_url || "",
      governance_epic: hgfs.intent.governance_epic || "",
    });
  }, [actorId, hgfs?.intent]);

  const latestExport = hgfs?.connector_exports?.at(-1) || null;
  const sourceHash = hgfs?.intent?.source_hash || "Not shaped";
  const selectedArtifact =
    hgfs?.derivative_artifacts?.find((artifact) => artifact.artifact_id === reviewForm.artifact_id) ||
    hgfs?.derivative_artifacts?.[0] ||
    null;

  useEffect(() => {
    if (!reviewForm.artifact_id && selectedArtifact?.artifact_id) {
      setReviewForm((current) => ({ ...current, artifact_id: selectedArtifact.artifact_id }));
    }
  }, [reviewForm.artifact_id, selectedArtifact?.artifact_id]);

  const canShape = useMemo(() => {
    return (
      intentForm.idea_description.trim() &&
      Number.isInteger(Number(intentForm.appetite_weeks)) &&
      Number(intentForm.appetite_weeks) >= 1 &&
      Number(intentForm.appetite_weeks) <= 6 &&
      intentForm.constraints.trim() &&
      intentForm.problem.trim() &&
      intentForm.success_criteria.trim() &&
      intentForm.shaping_doc_url.trim()
    );
  }, [intentForm]);

  const handleShape = () => {
    dispatch({
      type: "SHAPE_HGFS_INTENT",
      payload: {
        actorId,
        details: {
          ...intentForm,
          appetite_weeks: Number(intentForm.appetite_weeks),
        },
      },
    });
    setNotice("HGFS intent shaped.");
  };

  const handleAddCard = () => {
    const title = cardTitle.trim();
    if (!title) return;
    const artifactId = cardArtifactId.trim() || `artifact/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    dispatch({
      type: "ADD_HGFS_FLOW_CARD",
      payload: {
        actorId,
        card: {
          id: randomUUID(),
          title,
          derivative_artifact_id: artifactId,
        },
      },
    });
    setCardTitle("");
    setCardArtifactId("");
    setNotice("HGFS work card added.");
  };

  const handleMove = (card, toColumn) => {
    const limit = hgfs.flow.wip_limits[toColumn];
    const targetCount = hgfs.flow.columns[toColumn]?.length || 0;
    dispatch({
      type: "MOVE_HGFS_CARD",
      payload: { actorId, cardId: card.id, toColumn },
    });
    if (Number.isInteger(limit) && targetCount >= limit) {
      setNotice(`${COLUMN_LABELS[toColumn]} is at its WIP limit.`);
    } else {
      setNotice(`Moved to ${COLUMN_LABELS[toColumn]}.`);
    }
  };

  const handleLimitChange = (column, value) => {
    dispatch({
      type: "SET_HGFS_WIP_LIMIT",
      payload: {
        actorId,
        column,
        limit: value === "" ? null : Number(value),
      },
    });
    setNotice(`${COLUMN_LABELS[column]} WIP limit updated.`);
  };

  const handleReceipt = () => {
    dispatch({
      type: "RECORD_HGFS_INFERENCE_RECEIPT",
      payload: {
        actorId: receiptForm.adapter_id || "adapter:approved",
        receipt: receiptForm,
      },
    });
    setReviewForm((current) => ({ ...current, artifact_id: receiptForm.artifact_id }));
    setReceiptForm({ adapter_id: "ACDS", artifact_id: "", input_hash: "", output_hash: "" });
    setNotice("Adapter receipt recorded.");
  };

  const handleReview = (decision) => {
    dispatch({
      type: "RECORD_HGFS_REVIEW_DECISION",
      payload: {
        decision: {
          ...reviewForm,
          decision,
        },
      },
    });
    setNotice(`Review ${decision}.`);
  };

  const handleExport = () => {
    dispatch({
      type: "PREPARE_HGFS_CONNECTOR_EXPORT",
      payload: { actorId },
    });
    setNotice("Connector export prepared.");
  };

  if (!project || !hgfs) return null;

  return (
    <section className={styles.panel} aria-label="Thingstead HGFS">
      <div className={styles.header}>
        <h2 className={styles.title}>
          <GlyphIcon name="gate" size={16} />
          Thingstead HGFS
        </h2>
        <div className={styles.meta}>
          <span className={styles.badge}>{hgfs.intent.intent_id}</span>
          <span className={styles.badge}>{hgfs.cycle.cycle_start} to {hgfs.cycle.cycle_end}</span>
          <span className={styles.badge}>{hgfs.intent.status}</span>
        </div>
      </div>

      <div className={styles.grid}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>
            <GlyphIcon name="field" size={13} />
            Intent
          </h3>
          <div className={styles.field}>
            <label htmlFor="hgfs-idea">Idea Description</label>
            <textarea
              id="hgfs-idea"
              value={intentForm.idea_description}
              onChange={(event) => setIntentForm({ ...intentForm, idea_description: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-appetite">Appetite Weeks</label>
            <input
              id="hgfs-appetite"
              type="number"
              min="1"
              max="6"
              value={intentForm.appetite_weeks}
              onChange={(event) => setIntentForm({ ...intentForm, appetite_weeks: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-constraints">Constraints</label>
            <textarea
              id="hgfs-constraints"
              value={intentForm.constraints}
              onChange={(event) => setIntentForm({ ...intentForm, constraints: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-problem">Problem</label>
            <textarea
              id="hgfs-problem"
              value={intentForm.problem}
              onChange={(event) => setIntentForm({ ...intentForm, problem: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-success">Success Criteria</label>
            <textarea
              id="hgfs-success"
              value={intentForm.success_criteria}
              onChange={(event) => setIntentForm({ ...intentForm, success_criteria: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-rabbit-holes">Rabbit Holes</label>
            <textarea
              id="hgfs-rabbit-holes"
              value={intentForm.rabbit_holes}
              onChange={(event) => setIntentForm({ ...intentForm, rabbit_holes: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-shaping-doc">Basecamp Shaping Document</label>
            <input
              id="hgfs-shaping-doc"
              type="text"
              value={intentForm.shaping_doc_url}
              onChange={(event) => setIntentForm({ ...intentForm, shaping_doc_url: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-governance-epic">Jira Governance Epic</label>
            <input
              id="hgfs-governance-epic"
              type="text"
              value={intentForm.governance_epic}
              onChange={(event) => setIntentForm({ ...intentForm, governance_epic: event.target.value })}
            />
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={handleShape} disabled={!canShape}>
              <GlyphIcon name="check" size={13} />
              Shape Intent
            </button>
          </div>
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>
            <GlyphIcon name="audit" size={13} />
            Adapter Receipt
          </h3>
          <div className={styles.field}>
            <label htmlFor="hgfs-adapter">Adapter</label>
            <input
              id="hgfs-adapter"
              value={receiptForm.adapter_id}
              onChange={(event) => setReceiptForm({ ...receiptForm, adapter_id: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-artifact-id">Derivative Artifact ID</label>
            <input
              id="hgfs-artifact-id"
              value={receiptForm.artifact_id}
              onChange={(event) => setReceiptForm({ ...receiptForm, artifact_id: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-input-hash">Input Hash</label>
            <input
              id="hgfs-input-hash"
              value={receiptForm.input_hash}
              onChange={(event) => setReceiptForm({ ...receiptForm, input_hash: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-output-hash">Output Hash</label>
            <input
              id="hgfs-output-hash"
              value={receiptForm.output_hash}
              onChange={(event) => setReceiptForm({ ...receiptForm, output_hash: event.target.value })}
            />
          </div>
          <button
            type="button"
            className={styles.button}
            onClick={handleReceipt}
            disabled={
              !receiptForm.adapter_id.trim() ||
              !receiptForm.artifact_id.trim() ||
              !receiptForm.input_hash.trim() ||
              !receiptForm.output_hash.trim()
            }
          >
            <GlyphIcon name="check" size={13} />
            Record Receipt
          </button>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>
          <GlyphIcon name="guided" size={13} />
          Execution Board
        </h3>
        <div className={styles.actions}>
          <div className={styles.field}>
            <label htmlFor="hgfs-card-title">Work Card</label>
            <input
              id="hgfs-card-title"
              value={cardTitle}
              onChange={(event) => setCardTitle(event.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-card-artifact">Artifact ID</label>
            <input
              id="hgfs-card-artifact"
              value={cardArtifactId}
              onChange={(event) => setCardArtifactId(event.target.value)}
            />
          </div>
          <button type="button" className={styles.secondaryButton} onClick={handleAddCard} disabled={!cardTitle.trim()}>
            <GlyphIcon name="add" size={13} />
            Add Card
          </button>
        </div>
        <div className={styles.board}>
          {HGFS_COLUMNS.map((column) => {
            const cardIds = hgfs.flow.columns[column] || [];
            const limit = hgfs.flow.wip_limits[column];
            return (
              <div key={column} className={styles.column}>
                <div className={styles.columnHeader}>
                  <span>{COLUMN_LABELS[column]}</span>
                  <span>{cardIds.length}{Number.isInteger(limit) ? `/${limit}` : ""}</span>
                </div>
                <label className={styles.limitLabel}>
                  WIP
                  <input
                    aria-label={`${COLUMN_LABELS[column]} WIP limit`}
                    type="number"
                    min="0"
                    value={Number.isInteger(limit) ? limit : ""}
                    onChange={(event) => handleLimitChange(column, event.target.value)}
                  />
                </label>
                {cardIds.map((cardId) => {
                  const card = hgfs.flow.cards.find((item) => item.id === cardId);
                  if (!card) return null;
                  return (
                    <div key={card.id} className={styles.card}>
                      <div className={styles.cardTitle}>{card.title}</div>
                      <div className={styles.cardMoves}>
                        {HGFS_COLUMNS.filter((target) => target !== column).map((target) => (
                          <button
                            key={target}
                            type="button"
                            className={styles.moveButton}
                            onClick={() => handleMove(card, target)}
                            aria-label={`Move ${card.title} to ${COLUMN_LABELS[target]}`}
                            title={`Move to ${COLUMN_LABELS[target]}`}
                          >
                            <GlyphIcon name={moveIcon(target)} size={12} />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>
          <GlyphIcon name="review" size={13} />
          Review
        </h3>
        <div className={styles.reviewGrid}>
          <div className={styles.sourcePane}>
            <div className={styles.paneTitle}>Source</div>
            <div>{hgfs.intent.idea_description}</div>
            <div className={styles.mono}>{sourceHash}</div>
          </div>
          <div className={styles.derivativePane}>
            <div className={styles.paneTitle}>Derivative</div>
            {selectedArtifact ? (
              <>
                <div>{selectedArtifact.artifact_id}</div>
                <div>{selectedArtifact.status}</div>
                <div className={styles.mono}>{selectedArtifact.latest_receipt_id || ""}</div>
              </>
            ) : (
              <div>No derivative artifact.</div>
            )}
          </div>
        </div>
        <div className={styles.grid}>
          <div className={styles.field}>
            <label htmlFor="hgfs-review-artifact">Artifact</label>
            <select
              id="hgfs-review-artifact"
              value={reviewForm.artifact_id}
              onChange={(event) => setReviewForm({ ...reviewForm, artifact_id: event.target.value })}
            >
              <option value="">Select...</option>
              {(hgfs.derivative_artifacts || []).map((artifact) => (
                <option key={artifact.artifact_id} value={artifact.artifact_id}>
                  {artifact.artifact_id}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="hgfs-reviewer">Reviewer</label>
            <input
              id="hgfs-reviewer"
              value={reviewForm.reviewer_id}
              onChange={(event) => setReviewForm({ ...reviewForm, reviewer_id: event.target.value })}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="hgfs-review-comments">Comments</label>
          <textarea
            id="hgfs-review-comments"
            value={reviewForm.comments}
            onChange={(event) => setReviewForm({ ...reviewForm, comments: event.target.value })}
          />
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={() => handleReview("approved")}
            disabled={!reviewForm.artifact_id || !reviewForm.reviewer_id.trim()}
          >
            <GlyphIcon name="check" size={13} />
            Approve
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => handleReview("rejected")}
            disabled={!reviewForm.artifact_id || !reviewForm.reviewer_id.trim()}
          >
            <GlyphIcon name="x" size={13} />
            Reject
          </button>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>
          <GlyphIcon name="export" size={13} />
          Connector Export
        </h3>
        <button type="button" className={styles.secondaryButton} onClick={handleExport}>
          <GlyphIcon name="export" size={13} />
          Prepare Export
        </button>
        <div className={styles.exportPane}>
          <div className={styles.paneTitle}>Latest Bundle</div>
          <textarea
            className={styles.exportText}
            readOnly
            value={latestExport ? JSON.stringify(latestExport, null, 2) : ""}
          />
        </div>
      </div>

      {notice && <div className={styles.notice}>{notice}</div>}
    </section>
  );
}

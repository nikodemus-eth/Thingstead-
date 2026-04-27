import { useEffect, useState } from "react";
import GlyphIcon from "./GlyphIcon.jsx";
import styles from "./SovereigntyBrief.module.css";
import {
  fetchQuietSeedBrief,
  runQuietSeedProof,
} from "../utils/sovereigntyDemoBridge.js";

function shortHash(hash) {
  if (!hash) return "pending";
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

function artifactList(brief) {
  return Array.isArray(brief?.artifactsProduced) ? brief.artifactsProduced : [];
}

export default function SovereigntyBrief() {
  const [brief, setBrief] = useState(null);
  const [repoEvidenceRoot, setRepoEvidenceRoot] = useState("");
  const [thingspaceRoot, setThingspaceRoot] = useState("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    let cancelled = false;
    fetchQuietSeedBrief().then((data) => {
      if (cancelled || !data) return;
      setBrief(data.brief || null);
      setRepoEvidenceRoot(data.repoEvidenceRoot || "");
      setThingspaceRoot(data.thingspaceRoot || "");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const runDemo = async () => {
    setRunning(true);
    setStatus("running");
    const result = await runQuietSeedProof();
    setRunning(false);
    if (!result?.ok) {
      setStatus("failed");
      return;
    }
    setBrief(result.brief);
    setRepoEvidenceRoot(result.repoEvidenceRoot || "");
    setThingspaceRoot(result.thingspaceRoot || "");
    setStatus("archived");
  };

  const artifacts = artifactList(brief);

  return (
    <section className={styles.surface} aria-labelledby="sovereignty-brief-title">
      <div className={styles.toolbar}>
        <div>
          <p className={styles.eyebrow}>Sovereignty Brief</p>
          <h2 id="sovereignty-brief-title" className={styles.title}>
            {brief?.title || "Daily Intake -> Signed Plan -> Executed Outcome -> Archived Proof"}
          </h2>
        </div>
        <button
          type="button"
          className={styles.runButton}
          onClick={runDemo}
          disabled={running}
        >
          <GlyphIcon name="audit" size={14} />
          {running ? "Running" : "Run Demo"}
        </button>
      </div>

      <div className={styles.briefGrid}>
        <div className={styles.field}>
          <span>Plan Hash</span>
          <strong title={brief?.planHash || ""}>{shortHash(brief?.planHash)}</strong>
        </div>
        <div className={styles.field}>
          <span>Who Signed</span>
          <strong>{brief?.signer || "pending"}</strong>
        </div>
        <div className={styles.field}>
          <span>When Executed</span>
          <strong>{brief?.executedAt || "pending"}</strong>
        </div>
        <div className={styles.field}>
          <span>Acceptability Tier</span>
          <strong>{brief?.acceptabilityTier || status}</strong>
        </div>
      </div>

      <div className={styles.artifacts}>
        <h3>Artifacts Produced</h3>
        {artifacts.length > 0 ? (
          <ul>
            {artifacts.map((artifact) => (
              <li key={artifact}>{artifact}</li>
            ))}
          </ul>
        ) : (
          <p>No archived proof yet.</p>
        )}
      </div>

      <div className={styles.paths}>
        <div>
          <span>Repo Evidence</span>
          <code>{repoEvidenceRoot || "pending"}</code>
        </div>
        <div>
          <span>Thingspace</span>
          <code>{thingspaceRoot || "pending"}</code>
        </div>
      </div>
    </section>
  );
}

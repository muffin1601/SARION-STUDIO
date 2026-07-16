"use client";
import { useEffect, useState } from "react";
import { ImageOff, Sparkles, Check } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { EmptyState } from "@/components/shell/EmptyState";
import { friendlyErrorMessage } from "@/lib/friendlyError";
import { cn } from "@/lib/utils";
import type { ThumbnailMeta } from "@/lib/engineBridge/thumbnail";
import type { SeoMeta } from "@/lib/engineBridge/seo";
import panelStyles from "../ContextPanel.module.css";
import styles from "./ThumbnailSeoSection.module.css";

/** Thumbnail and Title are reviewed together here — per the creator-pipeline redesign,
 * they're one decision (what gets the click), not two separate screens landing minutes apart. */
export function ThumbnailSeoSection({ projectId }: { projectId: string }) {
  const [thumbMeta, setThumbMeta] = useState<ThumbnailMeta | null>(null);
  const [seoMeta, setSeoMeta] = useState<SeoMeta | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [generatingThumbs, setGeneratingThumbs] = useState(false);
  const [generatingSeo, setGeneratingSeo] = useState(false);
  const toast = useToast();

  async function refresh() {
    const [t, s] = await Promise.all([api.getThumbnails(projectId), api.getSeo(projectId)]);
    setThumbMeta(t.meta);
    setSeoMeta(s.meta);
    setLoaded(true);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function handleGenerateThumbnails() {
    setGeneratingThumbs(true);
    try {
      const { meta } = await api.generateThumbnails(projectId);
      setThumbMeta(meta);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't generate thumbnails", description: err instanceof Error ? err.message : undefined });
    } finally {
      setGeneratingThumbs(false);
    }
  }

  async function handleSelectThumbnail(candidateId: string) {
    try {
      const { meta } = await api.selectThumbnail(projectId, candidateId);
      setThumbMeta(meta);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't select thumbnail", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function handleGenerateSeo() {
    setGeneratingSeo(true);
    try {
      const { meta } = await api.generateSeo(projectId);
      setSeoMeta(meta);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't generate SEO draft", description: friendlyErrorMessage(err) });
    } finally {
      setGeneratingSeo(false);
    }
  }

  async function handleSelectTitle(index: number) {
    try {
      const { meta } = await api.selectSeoTitle(projectId, index);
      setSeoMeta(meta);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't select title", description: err instanceof Error ? err.message : undefined });
    }
  }

  if (!loaded) return <p className={panelStyles.listItemMeta}>Loading…</p>;

  return (
    <div>
      <div className={styles.subsection}>
        <p className={styles.subheader}>Thumbnail</p>
        {!thumbMeta || thumbMeta.candidates.length === 0 ? (
          <EmptyState
            icon={ImageOff}
            title="No thumbnail yet"
            description="Generate candidates from the real frames already rendered in this project."
            actionLabel={generatingThumbs ? "Generating…" : "Generate Thumbnails"}
            onAction={generatingThumbs ? undefined : handleGenerateThumbnails}
          />
        ) : (
          <>
            <div className={styles.candidateGrid} role="radiogroup" aria-label="Thumbnail candidates">
              {thumbMeta.candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={c.id === thumbMeta.selectedId}
                  aria-label={c.reason}
                  onClick={() => handleSelectThumbnail(c.id)}
                  title={c.reason}
                  className={cn(styles.candidate, c.id === thumbMeta.selectedId && styles.candidateSelected)}
                >
                  <img src={api.thumbnailFileUrl(projectId, c.id)} alt={c.reason} className={styles.candidateImg} />
                  {c.id === thumbMeta.selectedId && (
                    <span className={styles.candidateBadge}>
                      <Check size={11} color="#fff" aria-hidden="true" />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="mt-2" onClick={handleGenerateThumbnails} disabled={generatingThumbs}>
              <Sparkles className="h-3.5 w-3.5" /> {generatingThumbs ? "Regenerating…" : "Regenerate"}
            </Button>
          </>
        )}
      </div>

      <div>
        <p className={styles.subheader}>SEO</p>
        {!seoMeta ? (
          <EmptyState
            icon={Sparkles}
            title="No SEO draft yet"
            description="Draft a title, description, and tags from this project's real script and story."
            actionLabel={generatingSeo ? "Generating…" : "Generate SEO Draft"}
            onAction={generatingSeo ? undefined : handleGenerateSeo}
          />
        ) : (
          <>
            <p className={styles.fieldLabel} style={{ marginTop: 0 }}>
              Title options
            </p>
            <div role="radiogroup" aria-label="Title options">
              {seoMeta.draft.titles.map((title, i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={i === seoMeta.selectedTitleIndex}
                  className={cn(styles.titleOption, i === seoMeta.selectedTitleIndex && styles.titleOptionSelected)}
                  onClick={() => handleSelectTitle(i)}
                >
                  {title}
                </button>
              ))}
            </div>

            <p className={styles.fieldLabel}>Description</p>
            <p className={styles.description}>{seoMeta.draft.description}</p>

            <p className={styles.fieldLabel}>Tags</p>
            <div className={styles.tagRow}>
              {seoMeta.draft.tags.map((tag, i) => (
                <span key={i} className={styles.tag}>
                  {tag}
                </span>
              ))}
            </div>

            <Button size="sm" variant="ghost" className="mt-3" onClick={handleGenerateSeo} disabled={generatingSeo}>
              <Sparkles className="h-3.5 w-3.5" /> {generatingSeo ? "Regenerating…" : "Regenerate"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

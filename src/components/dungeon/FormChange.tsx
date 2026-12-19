import { useId, type CSSProperties } from "react";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { EdgeFilter } from "./EnemyIntent";
import styles from "./FormChange.module.css";

type FormStyle = CSSProperties & Record<`--${string}`, string | number>;

/** On the actor shell: keeps the new sprite hidden until its shadow stands. */
export const formChangeClass = styles.host;

/**
 * The King takes his monstrous form (CDI-127): the shadow of the beast rises
 * behind him, he fades into it and it becomes the beast. Nobody is stretched.
 */
export function FormChange({ from, url, placement }: { from: string; url: string | null; placement: CSSProperties }) {
  const id = `form-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const former = useEncounterVisualAsset(from);
  const { scale, anchor, pivotX } = former.descriptor;
  const formerPlacement: FormStyle = {
    "--visual-scale": scale,
    "--visual-anchor-x": `${anchor.x * 100}%`,
    "--visual-anchor-y": `${anchor.y * 100}%`,
    "--visual-pivot-x": `${(pivotX ?? anchor.x) * 100}%`,
  };
  const mask = (source: string): FormStyle => ({ maskImage: `url("${source}")`, WebkitMaskImage: `url("${source}")` });
  return (
    <div aria-hidden="true" className={styles.change} data-testid="dungeon-form-change">
      <svg className={styles.filters} height="0" width="0"><EdgeFilter id={id} /></svg>
      {url && <div className={styles.beast} style={placement}>
        <i className={`${styles.sprite} ${styles.shadow}`} style={mask(url)} />
        <img alt="" className={`${styles.sprite} ${styles.edge}`} draggable={false} src={url} style={{ filter: `url(#${id})` }} />
      </div>}
      {former.url && <div className={styles.former} style={formerPlacement}>
        <img alt="" className={styles.sprite} draggable={false} src={former.url} />
        <i className={`${styles.sprite} ${styles.light}`} style={mask(former.url)} />
      </div>}
      <svg className={styles.roar} viewBox="-100 -100 200 200"><circle r="98" /><circle r="90" /></svg>
    </div>
  );
}

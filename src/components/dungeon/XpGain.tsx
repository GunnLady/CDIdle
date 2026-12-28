import styles from "./XpGain.module.css";

/** Experience won, above each hero at the same time (CDI-104). */
export function XpGain({ xp }: { xp: number; key?: string }) {
  return <strong className={styles.label} data-testid="dungeon-combat-xp-gain">+{xp} XP</strong>;
}

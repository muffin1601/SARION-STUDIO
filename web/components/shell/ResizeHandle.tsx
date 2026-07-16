"use client";
import { PanelResizeHandle } from "react-resizable-panels";
import styles from "./ResizeHandle.module.css";

export function ResizeHandle() {
  return <PanelResizeHandle className={styles.handle} />;
}

"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, Plus, FolderKanban, Clapperboard, Settings, Search, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/lib/stores/editorStore";
import styles from "./PrimarySidebar.module.css";

const NAV = [
  { href: "/", label: "Projects", icon: FolderKanban },
  { href: "/renders", label: "Renders", icon: Clapperboard },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

/** The app-wide primary nav — replaces `components/layout/Sidebar.tsx` everywhere
 * (Home, project pages, and inside the Studio). Collapsible (icon-only <-> icon+label).
 * Only real, working destinations are listed — no disabled/"coming soon" entries; add a nav
 * item here once its page actually exists. */
export function PrimarySidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const toggleCommandPalette = useEditorStore((s) => s.toggleCommandPalette);

  return (
    <aside className={cn(styles.root, collapsed ? styles.collapsed : styles.expanded)}>
      <div className={styles.logoRow}>
        <div className={styles.logoMark}>
          <Sparkles size={16} />
        </div>
        {!collapsed && <span className={styles.logoText}>SARION Studio</span>}
      </div>

      {!collapsed && (
        <div className={styles.searchRow}>
          <button className={styles.searchButton} onClick={() => toggleCommandPalette(true)}>
            <Search size={14} />
            Search
            <kbd className={styles.searchKbd}>⌘K</kbd>
          </button>
        </div>
      )}

      <div className={styles.newProjectRow}>
        <Link href="/projects/new" className={cn(styles.navItem, styles.navItemActive)}>
          <Plus size={16} />
          {!collapsed && "New Project"}
          {collapsed && <span className={styles.tooltip}>New Project</span>}
        </Link>
      </div>

      <nav className={styles.nav}>
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} className={cn(styles.navItem, active && styles.navItemActive)}>
              <Icon size={16} />
              {!collapsed && label}
              {collapsed && <span className={styles.tooltip}>{label}</span>}
            </Link>
          );
        })}
      </nav>

      <button className={styles.collapseToggle} onClick={() => setCollapsed((v) => !v)} title={collapsed ? "Expand" : "Collapse"}>
        {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
      </button>
    </aside>
  );
}

"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shell/EmptyState";
import { StatCard } from "@/components/home/StatCard";
import { ProjectCard } from "@/components/home/ProjectCard";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import { FolderKanban, Clapperboard, HardDrive, Gauge, Plus, ArrowRight } from "lucide-react";

export default function HomePage() {
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: api.listProjects });
  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: api.getStats });
  const rendersQuery = useQuery({ queryKey: ["renders"], queryFn: api.listRenders });

  const projects = projectsQuery.data?.projects ?? [];
  const recentRenders = (rendersQuery.data?.renders ?? []).slice(0, 5);

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Welcome back</h1>
            <p className="text-muted text-sm mt-1">Generate a professional YouTube Short in minutes.</p>
          </div>
          <Button asChild size="lg">
            <Link href="/projects/new">
              <Plus className="h-4 w-4" /> Create Project
            </Link>
          </Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-4 gap-4 mt-8">
        <StatCard label="Projects" value={statsQuery.data?.projectCount ?? "—"} icon={FolderKanban} />
        <StatCard label="Renders" value={statsQuery.data?.renderCount ?? "—"} icon={Clapperboard} accent="bg-accent/15 text-accent" />
        <StatCard
          label="Storage used"
          value={statsQuery.data ? formatBytes(statsQuery.data.totalStorageBytes) : "—"}
          icon={HardDrive}
          accent="bg-white/10 text-white"
        />
        <StatCard
          label="Avg. quality score"
          value={statsQuery.data?.averageQualityScore ?? "—"}
          icon={Gauge}
          accent="bg-success/15 text-success"
        />
      </div>

      <div className="grid grid-cols-3 gap-8 mt-10">
        <div className="col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-white">Recent Projects</h2>
            {projects.length > 0 && (
              <Link href="/projects/new" className="text-xs text-primary flex items-center gap-1 hover:underline">
                New project <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          {projectsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon={Clapperboard}
              title="No projects yet"
              description="Create your first project — script to render in under 5 minutes."
              actionLabel="Create Project"
              onAction={() => (window.location.href = "/projects/new")}
            />
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {projects.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="font-display font-semibold text-white mb-4">Recent Renders</h2>
          <Card className="divide-y divide-border">
            {recentRenders.length === 0 ? (
              <div className="p-5 text-sm text-muted">No renders yet.</div>
            ) : (
              recentRenders.map((r) => (
                <Link
                  key={r.id}
                  href={`/projects/${r.projectId}`}
                  className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{r.projectName}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {r.resolution} · {formatBytes(r.fileSizeBytes)} · {formatRelativeTime(r.createdAt)}
                    </p>
                  </div>
                  {r.qualityScore !== undefined && (
                    <span className="text-xs font-medium text-success shrink-0 ml-2">{r.qualityScore}</span>
                  )}
                </Link>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

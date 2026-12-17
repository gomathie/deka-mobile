import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Ionicons } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { StatCard } from '@/components/stat-card';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatCompactCurrency, formatDate, formatShortDate } from '@/lib/format';
import { priorityMeta, projectStatusMeta, taskStatusMeta } from '@/lib/status';

const STATUS_FILTERS = ['all', 'active', 'planning', 'on_hold', 'completed'] as const;

export default function ProjectsScreen() {
  const { colors } = useTheme();
  const { data: projects, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getProjects,
  );
  const [filter, setFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const list = projects ?? [];
    const active = list.filter((project) => project.status === 'active');
    const avgProgress =
      list.length > 0 ? Math.round(list.reduce((sum, project) => sum + project.progress, 0) / list.length) : 0;
    const openTasks = list.reduce(
      (sum, project) => sum + project.tasks.filter((task) => task.status !== 'done').length,
      0,
    );
    return { active: active.length, avgProgress, openTasks };
  }, [projects]);

  const filtered = useMemo(() => {
    return (projects ?? []).filter((project) => filter === 'all' || project.status === filter);
  }, [projects, filter]);

  const filterOptions = useMemo(() => {
    const list = projects ?? [];
    return STATUS_FILTERS.map((status) => ({
      label: status === 'all' ? 'All' : projectStatusMeta(status).label,
      value: status,
      count: status === 'all' ? list.length : list.filter((project) => project.status === status).length,
    }));
  }, [projects]);

  if (loading && !projects) {
    return (
      <Screen>
        <LoadingView label="Loading projects…" />
      </Screen>
    );
  }

  if (error && !projects) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Projects & Tasks"
        subtitle={`${projects?.length ?? 0} projects`}
        onBack={() => router.back()}
      />

      <View style={styles.statGrid}>
        <StatCard
          label="Active projects"
          value={String(summary.active)}
          icon="folder-open-outline"
          tone="primary"
        />
        <StatCard
          label="Open tasks"
          value={String(summary.openTasks)}
          icon="checkmark-done-outline"
          tone="info"
          hint={`${summary.avgProgress}% avg progress`}
        />
      </View>

      <FilterChips options={filterOptions} value={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="folder-open-outline"
          title="No projects found"
          message="Try a different status filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((project) => {
            const meta = projectStatusMeta(project.status);
            const expanded = expandedId === project.id;
            const doneTasks = project.tasks.filter((task) => task.status === 'done').length;
            const budgetPct = project.budget > 0 ? (project.spent / project.budget) * 100 : 0;
            return (
              <Card key={project.id} style={styles.projectCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setExpandedId(expanded ? null : project.id)}
                  style={({ pressed }) => [styles.projectHeader, pressed && styles.pressed]}>
                  <View style={styles.projectTitleWrap}>
                    <Text style={[styles.projectName, { color: colors.text }]}>{project.name}</Text>
                    <Text style={[styles.projectClient, { color: colors.textSecondary }]}>
                      {project.client}
                    </Text>
                  </View>
                  <Badge label={meta.label} tone={meta.tone} size="md" />
                </Pressable>

                <View style={styles.progressBlock}>
                  <View style={styles.progressHeader}>
                    <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>Progress</Text>
                    <Text style={[styles.progressValue, { color: colors.text }]}>{project.progress}%</Text>
                  </View>
                  <ProgressBar
                    progress={project.progress}
                    color={project.status === 'completed' ? colors.success : colors.primary}
                  />
                </View>

                <View style={styles.metaGrid}>
                  <View style={styles.metaItem}>
                    <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Manager</Text>
                    <Text style={[styles.metaValue, { color: colors.text }]} numberOfLines={1}>
                      {project.manager}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Due date</Text>
                    <Text style={[styles.metaValue, { color: colors.text }]}>
                      {formatDate(project.dueDate)}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Budget used</Text>
                    <Text style={[styles.metaValue, { color: colors.text }]}>
                      {formatCompactCurrency(project.spent)} / {formatCompactCurrency(project.budget)}
                    </Text>
                  </View>
                </View>
                <View style={[styles.budgetTrack, { backgroundColor: colors.surfaceAlt }]}>
                  <View
                    style={[
                      styles.budgetFill,
                      {
                        width: `${Math.min(100, budgetPct)}%`,
                        backgroundColor: budgetPct > 90 ? colors.warning : colors.success,
                      },
                    ]}
                  />
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpandedId(expanded ? null : project.id)}
                  style={styles.tasksToggle}>
                  <Text style={[styles.tasksToggleText, { color: colors.primary }]}>
                    {expanded ? 'Hide tasks' : `Show tasks (${doneTasks}/${project.tasks.length} done)`}
                  </Text>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>

                {expanded ? (
                  <View style={[styles.tasksList, { borderTopColor: colors.border }]}>
                    {project.tasks.map((task, index) => {
                      const taskMeta = taskStatusMeta(task.status);
                      const prio = priorityMeta(task.priority);
                      return (
                        <View
                          key={task.id}
                          style={[
                            styles.taskRow,
                            index > 0 && {
                              borderTopWidth: StyleSheet.hairlineWidth,
                              borderTopColor: colors.border,
                            },
                          ]}>
                          <View style={styles.taskInfo}>
                            <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                            <Text style={[styles.taskMeta, { color: colors.textSecondary }]}>
                              {task.assignee} · due {formatShortDate(task.dueDate)}
                            </Text>
                          </View>
                          <View style={styles.taskBadges}>
                            <Badge label={prio.label} tone={prio.tone} />
                            <Badge label={taskMeta.label} tone={taskMeta.tone} />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  list: {
    gap: Spacing.md,
  },
  projectCard: {
    gap: Spacing.md,
  },
  projectHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  projectTitleWrap: {
    flex: 1,
    gap: 2,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '700',
  },
  projectClient: {
    fontSize: 12,
    fontWeight: '500',
  },
  progressBlock: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  metaItem: {
    flexGrow: 1,
    minWidth: 90,
    gap: 2,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  budgetTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  budgetFill: {
    height: '100%',
    borderRadius: 2,
  },
  tasksToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  tasksToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tasksList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    gap: 0,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  taskInfo: {
    flex: 1,
    gap: 2,
  },
  taskTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  taskMeta: {
    fontSize: 11,
  },
  taskBadges: {
    alignItems: 'flex-end',
    gap: 4,
  },
  pressed: {
    opacity: 0.75,
  },
});

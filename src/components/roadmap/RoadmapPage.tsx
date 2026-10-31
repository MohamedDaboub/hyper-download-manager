import React, { useState, useMemo } from 'react';
import {
  Compass,
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  Zap,
  Package,
  Cpu,
  Shield,
  Key,
  Layers,
  Server,
  Play,
  Terminal,
  Wifi,
  Smartphone,
  Activity,
  FileCheck,
  Filter,
  Globe,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { getRoadmapMilestones, RoadmapMilestone } from '../../i18n/roadmapData';

export const RoadmapPage: React.FC = () => {
  const { t, language } = useI18n();
  const [filter, setFilter] = useState<'all' | 'completed' | 'planned'>('all');

  const milestones: RoadmapMilestone[] = useMemo(
    () => getRoadmapMilestones(language),
    [language]
  );

  const filteredMilestones = milestones.filter((m) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return m.status === 'completed';
    if (filter === 'planned') return m.status === 'planned' || m.status === 'vision';
    return true;
  });

  const completedCount = milestones.filter((m) => m.status === 'completed').length;
  const totalCount = milestones.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  const getMilestoneIcon = (iconName: string) => {
    switch (iconName) {
      case 'zap':
        return <Zap className="w-5 h-5 text-emerald-400" />;
      case 'zap-yellow':
        return <Zap className="w-5 h-5 text-yellow-400" />;
      case 'check':
        return <CheckCircle2 className="w-5 h-5 text-emerald-400" />;
      case 'key':
        return <Key className="w-5 h-5 text-amber-400" />;
      case 'shield':
        return <Shield className="w-5 h-5 text-emerald-400" />;
      case 'layers':
        return <Layers className="w-5 h-5 text-emerald-400" />;
      case 'terminal':
        return <Terminal className="w-5 h-5 text-emerald-400" />;
      case 'server':
        return <Server className="w-5 h-5 text-emerald-400" />;
      case 'package':
        return <Package className="w-5 h-5 text-emerald-400" />;
      case 'play':
        return <Play className="w-5 h-5 text-rose-400" />;
      case 'cpu':
        return <Cpu className="w-5 h-5 text-indigo-400" />;
      case 'filecheck':
        return <FileCheck className="w-5 h-5 text-emerald-400" />;
      case 'filter':
        return <Filter className="w-5 h-5 text-emerald-400" />;
      case 'wifi':
        return <Wifi className="w-5 h-5 text-emerald-400" />;
      case 'globe':
        return <Globe className="w-5 h-5 text-emerald-400" />;
      case 'smartphone':
        return <Smartphone className="w-5 h-5 text-emerald-400" />;
      case 'activity':
        return <Activity className="w-5 h-5 text-emerald-400" />;
      case 'sparkles':
        return <Sparkles className="w-5 h-5 text-cyan-400" />;
      default:
        return <Zap className="w-5 h-5 text-emerald-400" />;
    }
  };

  const getStatusBadge = (status: RoadmapMilestone['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t('roadmap.statusDone')}</span>
          </span>
        );
      case 'in_progress':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-semibold animate-pulse">
            <Clock className="w-3.5 h-3.5" />
            <span>{t('roadmap.statusInProgress')}</span>
          </span>
        );
      case 'planned':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-semibold">
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('roadmap.statusPlanned')}</span>
          </span>
        );
      case 'vision':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/30 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('roadmap.statusVision')}</span>
          </span>
        );
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 select-none">
      {/* Header Banner */}
      <div className="mb-6 p-6 rounded-2xl glass-card border border-slate-700/80 shadow-glow-accent/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-purple-500/10 via-cyan-500/5 to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent flex-shrink-0">
              <Compass className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2 flex-wrap">
                <span>{t('roadmap.headerTitle')}</span>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {t('roadmap.headerBadge')}
                </span>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>
                    {progressPercent}% {t('roadmap.completed')} ({completedCount}/{totalCount} {t('roadmap.milestones')})
                  </span>
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                {t('roadmap.headerSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <div className="text-[11px] font-mono text-slate-400">
              {t('roadmap.globalProgress')}{' '}
              <span className="text-emerald-400 font-bold">
                {t('roadmap.deliveredOfTotal', { completed: completedCount, total: totalCount })}
              </span>
            </div>
            <div className="w-48 bg-slate-900 border border-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-emerald-500 via-cyan-500 to-purple-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6">
        {[
          { id: 'all', label: t('roadmap.tabAll', { total: totalCount }) },
          { id: 'completed', label: t('roadmap.tabCompleted', { completed: completedCount, total: totalCount }) },
          { id: 'planned', label: t('roadmap.tabPlanned', { remaining: totalCount - completedCount }) },
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={() => setFilter(btn.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              filter === btn.id
                ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Milestones List */}
      <div className="space-y-6">
        {filteredMilestones.map((m) => (
          <div
            key={m.version}
            className="glass-card rounded-2xl border border-slate-800/80 p-6 relative overflow-hidden transition-all hover:border-slate-700"
          >
            {/* Milestone Header */}
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-sm">
                  {getMilestoneIcon(m.iconName)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-cyan-300">{m.version}</span>
                    <span className="text-slate-500">•</span>
                    <h2 className="text-base font-bold text-white">{m.title}</h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {getStatusBadge(m.status)}
                <span className="text-[11px] font-mono text-slate-500">{m.targetDate}</span>
              </div>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-1.5 mb-5">
              {m.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-800 text-[10px] font-mono text-slate-400"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Feature Checklist */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-800/80">
              {m.features.map((feat) => (
                <div
                  key={feat.name}
                  className={`p-3 rounded-xl border transition-colors ${
                    feat.done
                      ? 'bg-emerald-950/15 border-emerald-500/20 text-slate-200'
                      : 'bg-slate-900/40 border-slate-800/80 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {feat.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-600 flex-shrink-0" />
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        feat.done ? 'text-white' : 'text-slate-300'
                      }`}
                    >
                      {feat.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 pl-6 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
